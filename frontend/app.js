// Shared JavaScript functions for all pages

const API_BASE = '/api';

// Check authentication status
async function checkAuth() {
  try {
    const response = await fetch(`${API_BASE}/health`, {
      credentials: 'include'
    });
    
    if (!response.ok && response.status === 401) {
      window.location.href = '/access.html';
      return false;
    }
    return true;
  } catch (error) {
    console.error('Auth check failed:', error);
    return false;
  }
}

// Logout function
async function logout() {
  try {
    await fetch(`${API_BASE}/logout`, {
      method: 'POST',
      credentials: 'include'
    });
    window.location.href = '/access.html';
  } catch (error) {
    console.error('Logout failed:', error);
    window.location.href = '/access.html';
  }
}

// Format date for display
function formatDate(dateString) {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

// Format currency
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
}

// Show alert message
function showAlert(message, type = 'info') {
  const alertDiv = document.createElement('div');
  alertDiv.className = `alert alert-${type}`;
  alertDiv.textContent = message;
  
  const container = document.querySelector('.container');
  if (container) {
    container.insertBefore(alertDiv, container.firstChild);
    
    setTimeout(() => {
      alertDiv.remove();
    }, 5000);
  }
}

// API call wrapper with error handling
async function apiCall(endpoint, options = {}) {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      credentials: 'include'
    });

    if (response.status === 401) {
      window.location.href = '/access.html';
      return null;
    }

    // Try to parse JSON, but handle non-JSON responses
    let data;
    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch (jsonError) {
        console.error('Failed to parse JSON:', jsonError);
        throw new Error('Invalid response from server');
      }
    } else {
      const text = await response.text();
      throw new Error(text || `Server error: ${response.status} ${response.statusText}`);
    }
    
    if (!response.ok) {
      throw new Error(data.error || `Request failed: ${response.status} ${response.statusText}`);
    }

    return data;
  } catch (error) {
    console.error('API call failed:', error);
    let errorMessage = error.message || 'An error occurred';
    
    // Handle network errors
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      errorMessage = 'Cannot connect to server. Please check if the backend is running.';
    }
    
    showAlert(errorMessage, 'error');
    return null;
  }
}

// Initialize page (check auth on load)
document.addEventListener('DOMContentLoaded', () => {
  // Don't check auth on access page
  if (!window.location.pathname.includes('access.html')) {
    checkAuth();
  }
});

