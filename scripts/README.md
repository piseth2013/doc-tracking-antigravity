# Manual Admin Account Creation Guide

This guide shows you how to manually pre-create protected admin accounts using the Firebase Console.

## Why Manual Creation?

Pre-creating admin accounts through Firebase Console ensures:
- ✅ No one can register with admin emails through the public signup
- ✅ No complex scripts or service account keys needed
- ✅ You control the exact credentials

---

## Step-by-Step Instructions

### Step 1: Create Admin User in Firebase Console

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project
3. Click **Authentication** in the left menu
4. Click the **Users** tab
5. Click **Add user** button
6. Enter the admin credentials:
   - **Email**: `admin@ministry.gov.kh`
   - **Password**: `Admin@Ministry2024` (or your choice)
7. Click **Add user**

### Step 2: Get the User UID

After creating the user, you'll see them in the users list. **Copy their UID** (it looks like: `abc123def456...`)

### Step 3: Create Admin Profile in Firestore

1. Click **Firestore Database** in the left menu
2. Click **+ Start collection** (if first time) or navigate to existing collections
3. Create/navigate to the `users` collection
4. Click **+ Add document**
5. Set **Document ID** to the **UID** you copied in Step 2
6. Add these fields:

| Field | Type | Value |
|-------|------|-------|
| `email` | string | `admin@ministry.gov.kh` |
| `role` | string | `Admin` |
| `level` | string | `System Administrator` |
| `description` | string | `Full system access - can manage all documents and override workflow.` |
| `canApprove` | boolean | `true` |
| `isAdmin` | boolean | `true` |
| `createdAt` | timestamp | (click "Add field" and select current timestamp) |

7. Click **Save**

### Step 4: Repeat for Additional Admins (Optional)

Repeat Steps 1-3 for each additional admin user:
- `admin@example.com` with password `Admin@Example2024`
- Or any other email you want to grant admin access

---

## Recommended Admin Credentials

**Admin 1 (Primary):**
- Email: `admin@ministry.gov.kh`
- Password: `Admin@Ministry2024`

**Admin 2 (Backup):**
- Email: `admin@example.com`
- Password: `Admin@Example2024`

⚠️ **IMPORTANT**: Change these passwords after first login!

---

## Verify Admin Access

1. Open your application
2. Click **Sign In**
3. Enter admin email and password
4. After login, check the top-right corner
5. You should see:
   - Role: **Admin**
   - Level: **System Administrator**
6. You should see all workflow action buttons on any document
7. You should see delete buttons on all documents

---

## Security Notes

✅ **Best Practices:**
- Pre-create admin accounts BEFORE deploying to production
- Use strong, unique passwords
- Never share admin credentials
- Store credentials in a password manager
- Regularly audit admin access

⚠️ **What to Update:**
- The `ADMIN_EMAILS` array in `src/App.jsx` (lines 49-52) should match the emails you create
- This ensures the app recognizes them as admins

---

## Troubleshooting

**Problem: "Email already in use"**
- Someone already registered with that email
- Delete that user from Authentication and try again

**Problem: "Admin can't see workflow buttons"**
- Check that `isAdmin` field is set to `true` (boolean, not string)
- Verify the email matches exactly in both Authentication and ADMIN_EMAILS array
- Try logging out and logging back in

**Problem: "Can't find users collection"**
- Make sure you created it in **Firestore Database**, not Realtime Database
- Collection name must be exactly `users` (lowercase)

---

## Alternative: Quick Copy-Paste

For faster setup, here's the exact Firestore document structure in JSON:

```json
{
  "email": "admin@ministry.gov.kh",
  "role": "Admin",
  "level": "System Administrator",
  "description": "Full system access - can manage all documents and override workflow.",
  "canApprove": true,
  "isAdmin": true,
  "createdAt": "2024-12-01T00:00:00Z"
}
```

Replace the UID and createdAt timestamp as needed.
