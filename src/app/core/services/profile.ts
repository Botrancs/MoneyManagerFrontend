import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface UserProfile {
  ID: number;
  name: string;
  email: string;
  created_at?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ProfileService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/auth`;

  getProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.apiUrl}/profile`);
  }

  updateProfile(data: { name: string; email: string }): Observable<any> {
    return this.http.patch(`${this.apiUrl}/profile`, data);
  }

  changePassword(data: {
    oldPassword: string;
    newPassword: string;
    confirmNewPassword: string;
  }): Observable<any> {
    return this.http.patch(`${this.apiUrl}/password`, data);
  }
}
