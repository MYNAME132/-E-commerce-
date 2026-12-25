import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { randomUUID } from 'crypto';
import * as path from 'path';
import * as fs from 'fs';

import { Project } from '../projects/entities/project.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';
import { Media } from '../media/entities/media.entity';
import { Session } from '../auth/entities/session.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderItem } from '../orders/entities/order-item.entity';

dotenv.config();

interface PhotoData {
  url: string;
  originalName: string;
  mimeType: string;
  size: number;
}

interface ProductData {
  name: string;
  description: string;
  price: number;
  stock: number;
  createdByEmail?: string;
  categories: string[];
  photos: PhotoData[];
}

interface UserData {
  email: string;
  name: string;
  password: string;
  role: string;
}

interface CategoryData {
  name: string;
  description: string;
}

interface SeedData {
  users: UserData[];
  categories: CategoryData[];
  products: ProductData[];
}

const dataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_NAME ?? 'ecommerce',
  entities: [Project, User, Product, Category, Media, Session, Order, OrderItem],
  synchronize: false,
});

async function main(): Promise<void> {
  await dataSource.initialize();
  console.log('Connected to database');

  const projectPublicKey = process.env.DEFAULT_PROJECT_PUBLIC_KEY;
  if (!projectPublicKey) {
    throw new Error('DEFAULT_PROJECT_PUBLIC_KEY is not set in .env');
  }

  const project = await dataSource.getRepository(Project).findOne({
    where: { publicKey: projectPublicKey },
  });

  if (!project) {
    throw new Error(`Project with public key "${projectPublicKey}" not found. Run the app first so it seeds the default project.`);
  }

  console.log(`Using project: "${project.name}" (${project.id})`);

  const rawData = fs.readFileSync(
    path.join(__dirname, 'seed-data.json'),
    'utf-8',
  );
  const seedData: SeedData = JSON.parse(rawData);

  await cleanup(project.id);

  const userMap = await seedUsers(seedData.users, project.id);
  const categoryMap = await seedCategories(seedData.categories, project.id);
  await seedProducts(seedData.products, project.id, userMap, categoryMap);

  await dataSource.destroy();
  console.log('\nSeeding complete.');
}

/**
 * Hard-deletes everything previously seeded for this project so the seed
 * produces a clean set. Runs in foreign-key-safe order. The project itself and
 * the env-seeded default admin (DEFAULT_ADMIN_EMAIL) are preserved.
 */
async function cleanup(projectId: string): Promise<void> {
  const adminEmail = process.env.DEFAULT_ADMIN_EMAIL ?? null;
  console.log('\n--- Removing previously seeded data ---');

  await dataSource.query('DELETE FROM payment_outbox_events WHERE project_id = $1', [projectId]);
  await dataSource.query('DELETE FROM payment_transactions WHERE project_id = $1', [projectId]);
  await dataSource.query(
    'DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE project_id = $1)',
    [projectId],
  );
  await dataSource.query('DELETE FROM orders WHERE project_id = $1', [projectId]);
  await dataSource.query(
    'DELETE FROM product_categories WHERE product_id IN (SELECT id FROM products WHERE project_id = $1)',
    [projectId],
  );
  await dataSource.query('DELETE FROM media WHERE project_id = $1', [projectId]);
  await dataSource.query('DELETE FROM products WHERE project_id = $1', [projectId]);
  await dataSource.query('DELETE FROM categories WHERE project_id = $1', [projectId]);
  await dataSource.query('DELETE FROM sessions WHERE project_id = $1', [projectId]);

  if (adminEmail) {
    await dataSource.query(
      'DELETE FROM users WHERE project_id = $1 AND email <> $2',
      [projectId, adminEmail],
    );
  } else {
    await dataSource.query('DELETE FROM users WHERE project_id = $1', [projectId]);
  }

  console.log('  done');
}

async function seedUsers(users: UserData[], projectId: string): Promise<Map<string, User>> {
  const repo = dataSource.getRepository(User);
  const map = new Map<string, User>();
  console.log('\n--- Users ---');

  for (const userData of users) {
    const existing = await repo.findOne({
      where: { email: userData.email, projectId },
    });

    if (existing) {
      console.log(`  skip  ${userData.email} (already exists)`);
      map.set(userData.email, existing);
      continue;
    }

    const hashedPassword = await bcrypt.hash(userData.password, 10);

    const user = repo.create({
      email: userData.email,
      name: userData.name,
      password: hashedPassword,
      role: userData.role as UserRole,
      projectId,
    });

    await repo.save(user);
    map.set(userData.email, user);
    console.log(`  added ${userData.email} (${userData.role})`);
  }

  return map;
}

async function seedCategories(
  categories: CategoryData[],
  projectId: string,
): Promise<Map<string, Category>> {
  const repo = dataSource.getRepository(Category);
  const map = new Map<string, Category>();
  console.log('\n--- Categories ---');

  for (const categoryData of categories) {
    const existing = await repo.findOne({
      where: { name: categoryData.name, projectId },
    });

    if (existing) {
      console.log(`  skip  "${categoryData.name}" (already exists)`);
      map.set(categoryData.name, existing);
      continue;
    }

    const category = repo.create({
      name: categoryData.name,
      description: categoryData.description ?? null,
      projectId,
    });

    await repo.save(category);
    map.set(categoryData.name, category);
    console.log(`  added "${categoryData.name}"`);
  }

  return map;
}

async function seedProducts(
  products: ProductData[],
  projectId: string,
  userMap: Map<string, User>,
  categoryMap: Map<string, Category>,
): Promise<void> {
  const productRepo = dataSource.getRepository(Product);
  const mediaRepo = dataSource.getRepository(Media);
  console.log('\n--- Products ---');

  for (const productData of products) {
    const existing = await productRepo.findOne({
      where: { name: productData.name, projectId },
    });

    if (existing) {
      console.log(`  skip  "${productData.name}" (already exists)`);
      continue;
    }

    let createdBy: string | null = null;
    if (productData.createdByEmail) {
      const creator = userMap.get(productData.createdByEmail);
      if (!creator) {
        throw new Error(
          `Unknown createdByEmail "${productData.createdByEmail}" for product "${productData.name}"`,
        );
      }
      createdBy = creator.id;
    }

    const categories: Category[] = [];
    for (const categoryName of productData.categories) {
      const category = categoryMap.get(categoryName);
      if (!category) {
        throw new Error(
          `Unknown category "${categoryName}" for product "${productData.name}"`,
        );
      }
      categories.push(category);
    }

    const product = productRepo.create({
      name: productData.name,
      description: productData.description,
      price: productData.price,
      stock: productData.stock,
      projectId,
      createdBy,
    });

    const savedProduct = await productRepo.save(product);

    if (categories.length > 0) {
      await dataSource
        .createQueryBuilder()
        .relation(Product, 'categories')
        .of(savedProduct.id)
        .add(categories.map((category) => category.id));
    }

    for (let i = 0; i < productData.photos.length; i++) {
      const photo = productData.photos[i];
      const objectId = randomUUID();
      const ext = photo.originalName.split('.').pop() ?? 'jpg';

      const media = mediaRepo.create({
        key: `${projectId}/${objectId}.${ext}`,
        url: photo.url,
        mimeType: photo.mimeType,
        size: photo.size,
        originalName: photo.originalName,
        displayOrder: i + 1,
        productId: savedProduct.id,
        userId: null,
        projectId,
      });

      await mediaRepo.save(media);
    }

    console.log(
      `  added "${productData.name}" (${categories.length} categories, ${productData.photos.length} photos)`,
    );
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
