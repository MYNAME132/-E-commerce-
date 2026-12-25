import { Component, OnInit, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatBadgeModule } from '@angular/material/badge';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { AuthService } from './services/auth.service';
import { CartService } from './services/cart.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatBadgeModule,
    MatMenuModule,
    MatDividerModule,
  ],
  template: `
    <mat-toolbar color="primary" class="toolbar">
      <a routerLink="/products" class="brand">ShopNow</a>
      <span class="spacer"></span>
      <a mat-button routerLink="/products">Products</a>

      @if (auth.isLoggedIn()) {
        <a mat-button routerLink="/orders">My Orders</a>

        @if (auth.isAdmin()) {
          <button mat-button [matMenuTriggerFor]="adminMenu">
            Admin <mat-icon>expand_more</mat-icon>
          </button>
          <mat-menu #adminMenu="matMenu">
            <a mat-menu-item routerLink="/admin/products">
              <mat-icon>inventory_2</mat-icon> Products
            </a>
            <a mat-menu-item routerLink="/admin/orders">
              <mat-icon>receipt_long</mat-icon> Orders
            </a>
            <a mat-menu-item routerLink="/admin/users">
              <mat-icon>people</mat-icon> Users
            </a>
            <a mat-menu-item routerLink="/admin/categories">
              <mat-icon>label</mat-icon> Categories
            </a>
          </mat-menu>
        }

        <button mat-icon-button routerLink="/cart" title="Cart">
          @if (cart.count() > 0) {
            <mat-icon [matBadge]="cart.count()" matBadgeColor="accent" matBadgeSize="small">shopping_cart</mat-icon>
          } @else {
            <mat-icon>shopping_cart</mat-icon>
          }
        </button>

        <button mat-icon-button [matMenuTriggerFor]="userMenu" title="Account">
          <mat-icon>account_circle</mat-icon>
        </button>
        <mat-menu #userMenu="matMenu">
          <div class="user-info" mat-menu-item disabled>
            <span>{{ auth.currentUser()?.email }}</span>
          </div>
          <mat-divider />
          <button mat-menu-item (click)="logout()">
            <mat-icon>logout</mat-icon> Logout
          </button>
        </mat-menu>
      } @else {
        <button mat-icon-button routerLink="/cart" title="Cart">
          <mat-icon>shopping_cart</mat-icon>
        </button>
        <a mat-button routerLink="/login">Login</a>
        <a mat-raised-button color="accent" routerLink="/register">Register</a>
      }
    </mat-toolbar>

    <main class="app-content">
      <router-outlet />
    </main>
  `,
  styles: [`
    .toolbar { position: sticky; top: 0; z-index: 100; }
    .brand { font-size: 20px; font-weight: 700; text-decoration: none; color: white; margin-right: 8px; }
    .spacer { flex: 1 1 auto; }
    .user-info { font-size: 13px; color: #666; padding: 8px 16px; }
  `],
})
export class AppComponent implements OnInit {
  auth = inject(AuthService);
  cart = inject(CartService);

  ngOnInit(): void {
    this.auth.restoreSession();
  }

  logout(): void {
    this.auth.logout().subscribe();
  }
}
