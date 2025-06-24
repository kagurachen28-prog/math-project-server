# Admin Dashboard Access Guide

## Current Status

The admin authentication has been fully implemented with the following features:

1. **Backend**: Admin status is stored in the `is_admin` field in the users table
2. **JWT Token**: Admin status is included in the JWT token payload
3. **Frontend**: Admin dashboard appears in the user dropdown menu for admin users

## Known Admin Users

- `xingjingx@gmail.com` (is_admin = 1)
- `admin` (is_admin = 1)

## How to Access Admin Dashboard

1. **Login** with an admin account
2. **Click on your avatar** in the top-right corner
3. **Look for "Admin Dashboard"** in the dropdown menu
4. Click it to access the admin panel at `/admin`

## Troubleshooting

### If Admin Dashboard doesn't appear:

1. **Check Browser Console** for debug messages:
   - Look for "Login response user data" - should show `roles: ['admin']`
   - Look for "Dropdown render - Admin check" - should show `showAdmin: true`

2. **Run the Fix Script** in browser console:
   ```javascript
   fetch('/public/fix-admin.js').then(r => r.text()).then(eval)
   ```
   This will manually set admin roles and trigger UI updates.

3. **Check Admin Status** in browser console:
   ```javascript
   fetch('/public/check-admin.js').then(r => r.text()).then(eval)
   ```
   This will show detailed admin authentication status.

4. **Look for Debug Panel**: In development mode, there's a debug panel in the bottom-right corner showing:
   - Current email
   - Current roles
   - Token status
   - Admin status

### Server-side Verification

Run this command to verify admin authentication:
```bash
node scripts/check-admin-auth.js <email> <password>
```

## How It Works

1. **Login Process**:
   - Server validates credentials and checks `is_admin` field
   - JWT token is generated with `is_admin` and `roles` fields
   - Frontend stores roles in localStorage

2. **UI Updates**:
   - BasicLayout listens for role changes
   - Username changes trigger role re-check
   - Custom events ensure UI updates immediately

3. **Admin Check Hook**:
   - `useAdminCheck` hook manages admin status
   - Checks both localStorage and backend
   - Automatically syncs mismatches

## Common Issues

1. **Roles not updating**: The UI may need a manual trigger. Use the fix script above.
2. **Username shows as "User"**: This is fixed now - it should show the actual email.
3. **404 on /admin**: Make sure you're logged in with admin privileges.

## Development Tips

- The debug panel (bottom-right) shows real-time admin status
- Console logs provide detailed authentication flow
- Storage events and custom events trigger UI updates

## Security Notes

- Admin status is verified on both frontend and backend
- JWT tokens include admin status for quick checks
- Backend endpoints verify admin status independently
- Never rely solely on frontend checks for security