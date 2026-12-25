import { Component, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialog, MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { UserService, UpdateUserDto } from '../../../services/user.service';
import { User } from '../../../core/models/auth.model';

@Component({
  selector: 'app-user-dialog',
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Edit User</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="dialog-form">
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Name</mat-label>
          <input matInput formControlName="name" />
        </mat-form-field>
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Role</mat-label>
          <mat-select formControlName="role">
            <mat-option value="user">User</mat-option>
            <mat-option value="admin">Admin</mat-option>
          </mat-select>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Cancel</button>
      <button mat-raised-button color="primary" (click)="save()">Save</button>
    </mat-dialog-actions>
  `,
  styles: [`.dialog-form { display: flex; flex-direction: column; min-width: 300px; padding-top: 8px; } .full-width { width: 100%; margin-bottom: 8px; }`],
})
export class UserDialogComponent {
  private fb = inject(FormBuilder);
  private dialogRef = inject(MatDialogRef<UserDialogComponent>);
  data: User = inject(MAT_DIALOG_DATA);

  form = this.fb.group({
    name: [this.data.name ?? ''],
    role: [this.data.role, Validators.required],
  });

  save(): void {
    this.dialogRef.close(this.form.value);
  }
}

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [
    DatePipe,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatChipsModule,
    MatSnackBarModule,
    MatDialogModule,
  ],
  template: `
    <h1 class="page-title">Manage Users</h1>

    @if (loading) {
      <div class="spinner-center"><mat-spinner /></div>
    } @else {
      <table mat-table [dataSource]="users" class="full-width-table">
        <ng-container matColumnDef="name">
          <th mat-header-cell *matHeaderCellDef>Name</th>
          <td mat-cell *matCellDef="let u">{{ u.name ?? '—' }}</td>
        </ng-container>
        <ng-container matColumnDef="email">
          <th mat-header-cell *matHeaderCellDef>Email</th>
          <td mat-cell *matCellDef="let u">{{ u.email }}</td>
        </ng-container>
        <ng-container matColumnDef="role">
          <th mat-header-cell *matHeaderCellDef>Role</th>
          <td mat-cell *matCellDef="let u">
            <mat-chip [class]="u.role === 'admin' ? 'chip-admin' : 'chip-user'">{{ u.role }}</mat-chip>
          </td>
        </ng-container>
        <ng-container matColumnDef="created">
          <th mat-header-cell *matHeaderCellDef>Joined</th>
          <td mat-cell *matCellDef="let u">{{ u.createdAt | date:'mediumDate' }}</td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let u">
            <button mat-icon-button color="primary" (click)="openDialog(u)" title="Edit">
              <mat-icon>edit</mat-icon>
            </button>
            <button mat-icon-button color="warn" (click)="deleteUser(u)" title="Delete">
              <mat-icon>delete</mat-icon>
            </button>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns;"></tr>
      </table>
    }
  `,
  styles: [`
    .page-title { margin-bottom: 24px; }
    .spinner-center { display: flex; justify-content: center; padding: 48px; }
    .full-width-table { width: 100%; }
    .chip-admin { background-color: #e8eaf6 !important; }
    .chip-user { background-color: #f5f5f5 !important; }
  `],
})
export class AdminUsersComponent implements OnInit {
  private userService = inject(UserService);
  private dialog = inject(MatDialog);
  private snackBar = inject(MatSnackBar);

  users: User[] = [];
  loading = true;
  columns = ['name', 'email', 'role', 'created', 'actions'];

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.userService.getUsers().subscribe({
      next: (users) => { this.users = users; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }

  openDialog(user: User): void {
    const ref = this.dialog.open(UserDialogComponent, { data: user, width: '360px' });
    ref.afterClosed().subscribe((result: UpdateUserDto | undefined) => {
      if (!result) {
        return;
      }
      this.userService.updateUser(user.id, result).subscribe({
        next: () => { this.snackBar.open('User updated', '', { duration: 2000 }); this.load(); },
        error: () => this.snackBar.open('Update failed', '', { duration: 2000 }),
      });
    });
  }

  deleteUser(user: User): void {
    if (!confirm(`Delete user ${user.email}?`)) {
      return;
    }
    this.userService.deleteUser(user.id).subscribe({
      next: () => { this.snackBar.open('User deleted', '', { duration: 2000 }); this.load(); },
      error: () => this.snackBar.open('Delete failed', '', { duration: 2000 }),
    });
  }
}
