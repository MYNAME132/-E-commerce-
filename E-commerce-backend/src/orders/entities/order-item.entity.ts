import {
  Entity,
  Column,
  Index,
  ManyToOne,
  JoinColumn,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Order } from './order.entity';
import { Product } from '../../products/entities/product.entity';
import { ApiProperty } from '@nestjs/swagger';

const decimalTransformer = {
  to: (value: number) => value,
  from: (value: string) => parseFloat(value),
};

@Entity('order_items')
@Index('idx_order_items_order', ['orderId'])
@Index('idx_order_items_product', ['productId'])
export class OrderItem {
  @ApiProperty({ description: 'Unique identifier', format: 'uuid', example: 'b1cc299f-9cf0-4aa9-8812-bdf5f7654113' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ description: 'Timestamp when the item was added to the order', example: '2026-12-24T10:00:00.000Z' })
  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ApiProperty({ description: 'Timestamp when the item was last updated', example: '2026-12-24T10:00:00.000Z' })
  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ApiProperty({ description: 'ID of the parent order', format: 'uuid', example: 'a3bb189e-8bf9-3888-9912-ace4e6543002' })
  @Column({ name: 'order_id' })
  orderId: string;

  @ManyToOne(() => Order, (order) => order.items, { nullable: false })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @ApiProperty({ description: 'ID of the product ordered', format: 'uuid', example: 'ba5c2ce9-a002-4ff7-b376-f6dfde86b0ce' })
  @Column({ name: 'product_id' })
  productId: string;

  @ApiProperty({ type: () => Product, description: 'Product details at the time of ordering' })
  @ManyToOne(() => Product, { nullable: false })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @ApiProperty({ description: 'Number of units ordered', minimum: 1, example: 3 })
  @Column({ type: 'int' })
  quantity: number;

  @ApiProperty({ description: 'Product price at the time the order was placed', example: 49.99 })
  @Column({ name: 'unit_price', type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
  unitPrice: number;
}
