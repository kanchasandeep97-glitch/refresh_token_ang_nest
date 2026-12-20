import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService, User } from '../../core/auth.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css'],
})
export class DashboardComponent implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);

  user: User | null = null;
  data: unknown = null;
  error = '';
  loggingOut = false;

  ngOnInit(): void {
    this.auth.me().subscribe({
      next: (res) => (this.user = res.user),
      error: () => this.router.navigate(['/login']),
    });

    this.auth.getDashboard().subscribe({
      next: (res) => (this.data = res),
      error: (err) =>
        (this.error = err?.error?.message || 'Failed to load data'),
    });
  }

  logout(): void {
    this.loggingOut = true;
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login']),
    });
  }
}
