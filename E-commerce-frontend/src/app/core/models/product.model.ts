import { Category } from './category.model';

export { Category };

export interface Media {
  id: string;
  url: string;
  mimeType: string;
  originalName: string;
  displayOrder: number | null;
}

export enum ProductSort {
  CREATED = 'createdAt',
  POPULARITY = 'popularity',
  RELEVANCE = 'relevance',
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  viewCount: number;
  relevanceScore: number;
  createdBy: string | null;
  media: Media[];
  categories: Category[];
  createdAt: string;
}
