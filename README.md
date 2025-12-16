# Onday Boutique Studio - Order Management System

A private, mobile-responsive web application for managing custom suit orders, customers, and payments for Onday Boutique Studio.

## Features

- **Customer Management**: Add, edit, and manage customer information
- **Order Tracking**: Track orders with suit types, measurements, delivery dates, and status
- **Payment Management**: Record partial and full payments for orders
- **Dashboard**: View active orders, due dates, and pending payments
- **Mobile-First Design**: Optimized for mobile devices with large touch-friendly buttons
- **Secure Access**: Secret-key based authentication with JWT tokens

## Tech Stack

- **Frontend**: HTML, CSS, JavaScript (Vanilla)
- **Backend**: Node.js with Express
- **Database**: Firebase Firestore
- **Authentication**: JWT-based with httpOnly cookies

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Firebase project with Firestore enabled
- Firebase service account key (JSON file)

## Setup Instructions

### 1. Clone or Download the Project

```bash
cd onday-boutique-app
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install
```

### 3. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project or select an existing one
3. **Enable Firestore Database:**
   - Go to Firestore Database in the left menu
   - Click "Create Database"
   - Choose "Start in test mode" (we'll secure it with rules)
   - Select a location (choose closest to you)
4. **Enable Firestore API (IMPORTANT):**
   - Go to [Google Cloud Console - Firestore API](https://console.cloud.google.com/apis/library/firestore.googleapis.com)
   - Or visit: `https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=YOUR_PROJECT_ID`
   - Click "Enable" button
   - Wait 2-3 minutes for the API to be fully enabled
5. Go to Firebase Console > Project Settings > Service Accounts
6. Click "Generate New Private Key" to download the service account JSON file
7. Save this file securely (e.g., `backend/firebase-service-account.json`)

### 4. Configure Environment Variables

Create a `.env` file in the `backend` directory:

```env
# Server Configuration
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000

# Authentication
SECRET_KEY=your-secret-key-here-change-this
JWT_SECRET=your-jwt-secret-here-change-this

# Firebase Configuration
# Option 1: Path to service account JSON file
FIREBASE_SERVICE_ACCOUNT_PATH=./firebase-service-account.json

# Option 2: Or provide JSON as environment variable (for production)
# FIREBASE_SERVICE_ACCOUNT={"type":"service_account","project_id":"..."}
```

**Important**: 
- Change `SECRET_KEY` to a strong secret key for accessing the system
- Change `JWT_SECRET` to a strong secret for JWT token signing
- Never commit `.env` file or service account keys to version control

### 5. Firestore Security Rules

Set up Firestore security rules to deny all public access (all access is through backend):

1. Go to Firebase Console > Firestore Database > Rules
2. Set the following rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Deny all public access - backend only
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### 6. Firestore Indexes

Create the following composite indexes in Firestore:

1. Go to Firebase Console > Firestore Database > Indexes
2. Create these indexes:

**Collection: orders**
- Fields: `customer_id` (Ascending), `created_at` (Descending)
- Fields: `status` (Ascending), `created_at` (Descending)

**Collection: payments**
- Fields: `order_id` (Ascending), `payment_date` (Descending)

### 7. Start the Server

```bash
cd backend
npm start
```

For development with auto-reload:

```bash
npm run dev
```

The server will start on `http://localhost:3000`

### 8. Access the Application

1. Open your browser and navigate to `http://localhost:3000`
2. You will be redirected to `/access.html`
3. Enter your secret key (set in `.env` file)
4. Upon successful authentication, you'll be redirected to the dashboard

## Project Structure

```
onday-boutique-app/
├── backend/
│   ├── server.js              # Express server setup
│   ├── firebase.js            # Firebase Admin SDK initialization
│   ├── middleware/
│   │   └── auth.js            # JWT authentication middleware
│   ├── routes/
│   │   ├── access.js          # Authentication routes
│   │   ├── customers.js       # Customer CRUD operations
│   │   ├── orders.js          # Order CRUD operations
│   │   └── payments.js        # Payment CRUD operations
│   ├── package.json
│   └── .env                   # Environment variables (create this)
├── frontend/
│   ├── access.html            # Secret key access page
│   ├── dashboard.html         # Main dashboard
│   ├── customers.html         # Customer management
│   ├── orders.html            # Order management
│   ├── payments.html          # Payment management
│   ├── styles.css             # Mobile-responsive styles
│   └── app.js                 # Shared JavaScript functions
└── README.md
```

## API Endpoints

All API endpoints require authentication (JWT cookie).

### Authentication
- `POST /api/access` - Verify secret key and get JWT token
- `POST /api/logout` - Clear authentication cookie

### Customers
- `GET /api/customers` - Get all customers
- `GET /api/customers/:id` - Get customer by ID
- `POST /api/customers` - Create new customer
- `PUT /api/customers/:id` - Update customer
- `DELETE /api/customers/:id` - Delete customer (if no orders exist)

### Orders
- `GET /api/orders` - Get all orders (with optional `customer_id` or `status` query params)
- `GET /api/orders/:id` - Get order by ID (includes payments)
- `POST /api/orders` - Create new order
- `PUT /api/orders/:id` - Update order
- `DELETE /api/orders/:id` - Delete order (if no payments exist)

### Payments
- `GET /api/payments` - Get all payments (with optional `order_id` query param)
- `GET /api/payments/:id` - Get payment by ID
- `POST /api/payments` - Create new payment
- `PUT /api/payments/:id` - Update payment (remarks and mode only)

## Data Structure

### Customers Collection
```javascript
{
  id: "auto-generated",
  name: "string",
  phone: "string",
  address: "string",
  created_at: Timestamp
}
```

### Orders Collection
```javascript
{
  id: "auto-generated",
  customer_id: "reference to customer",
  suit_type: "string (e.g., Salwar Suit, Lehenga, Blouse)",
  fabric_details: "string",
  measurements: "object or string",
  delivery_date: Timestamp | null,
  total_amount: number,
  status: "pending" | "stitching" | "completed" | "delivered",
  notes: "string",
  created_at: Timestamp
}
```

### Payments Collection
```javascript
{
  id: "auto-generated",
  order_id: "reference to order",
  amount_paid: number,
  payment_mode: "cash" | "upi" | "bank" | "other",
  payment_date: Timestamp,
  remarks: "string",
  created_at: Timestamp
}
```

## Business Logic

- **Pending Amount Calculation**: `pending_amount = total_amount - sum(all payments for order)`
- **Payment Validation**: Payments cannot exceed order total amount
- **Payment Integrity**: Payments cannot be deleted (only remarks and mode can be updated)
- **Customer Deletion**: Customers can only be deleted if they have no orders
- **Order Deletion**: Orders can only be deleted if they have no payments

## Security Features

- Secret-key based access (no username/password)
- JWT tokens stored in httpOnly cookies
- Rate limiting on access attempts (5 attempts per 15 minutes)
- All Firestore access through backend only
- No Firebase credentials exposed on frontend
- Firestore rules deny all public access

## Mobile Optimization

- Single-column layout for mobile devices
- Large touch-friendly buttons (minimum 48px height)
- Responsive tables with horizontal scroll
- Minimal typing required
- Optimized form inputs for mobile keyboards

## Production Deployment

1. Set `NODE_ENV=production` in `.env`
2. Use HTTPS for secure cookie transmission
3. Set `FRONTEND_URL` to your production domain
4. Use strong, randomly generated secrets for `SECRET_KEY` and `JWT_SECRET`
5. Consider using environment variables for Firebase service account instead of file
6. Set up proper CORS origins
7. Use a process manager like PM2 for Node.js

## Troubleshooting

### Firebase Connection Issues
- Verify service account JSON file path is correct
- Check that Firestore is enabled in Firebase Console
- Ensure service account has proper permissions

### Authentication Issues
- Clear browser cookies and try again
- Verify `SECRET_KEY` matches in `.env` file
- Check server logs for JWT errors

### CORS Errors
- Ensure `FRONTEND_URL` in `.env` matches your frontend URL
- Check that credentials are included in fetch requests

## License

Private project for Onday Boutique Studio.

## Support

For issues or questions, contact the development team.

