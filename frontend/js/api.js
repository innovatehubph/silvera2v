// SilveraV2 API Client
// Integrates with SilveraV2 backend at http://localhost:3852

const API_BASE_URL = 'http://localhost:3852/api';

class SilveraAPI {
    constructor() {
        this.baseUrl = API_BASE_URL;
        this.token = localStorage.getItem('silvera_token');
    }

    // Set authentication token
    setToken(token) {
        this.token = token;
        localStorage.setItem('silvera_token', token);
    }

    // Clear authentication token
    clearToken() {
        this.token = null;
        localStorage.removeItem('silvera_token');
    }

    // Get headers for requests
    getHeaders() {
        const headers = {
            'Content-Type': 'application/json'
        };
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }
        return headers;
    }

    // Generic request handler
    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        const config = {
            ...options,
            headers: {
                ...this.getHeaders(),
                ...options.headers
            }
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Request failed');
            }

            return data;
        } catch (error) {
            console.error(`API Error [${endpoint}]:`, error);
            throw error;
        }
    }

    // ==================== AUTH ====================

    // Login
    async login(email, password) {
        const data = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });
        this.setToken(data.token);
        return data;
    }

    // Register
    async register(name, email, password) {
        const data = await this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password })
        });
        this.setToken(data.token);
        return data;
    }

    // Get current user
    async getMe() {
        return await this.request('/auth/me');
    }

    // Logout
    logout() {
        this.clearToken();
    }

    // ==================== PRODUCTS ====================

    // Get all products
    async getProducts(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return await this.request(`/products${queryString ? '?' + queryString : ''}`);
    }

    // Get single product
    async getProduct(id) {
        return await this.request(`/products/${id}`);
    }

    // Create product (admin)
    async createProduct(productData) {
        return await this.request('/products', {
            method: 'POST',
            body: JSON.stringify(productData)
        });
    }

    // Update product (admin)
    async updateProduct(id, productData) {
        return await this.request(`/products/${id}`, {
            method: 'PUT',
            body: JSON.stringify(productData)
        });
    }

    // Delete product (admin)
    async deleteProduct(id) {
        return await this.request(`/products/${id}`, {
            method: 'DELETE'
        });
    }

    // ==================== CATEGORIES ====================

    // Get all categories
    async getCategories() {
        return await this.request('/categories');
    }

    // Get single category
    async getCategory(id) {
        return await this.request(`/categories/${id}`);
    }

    // ==================== ORDERS ====================

    // Get user orders
    async getOrders() {
        return await this.request('/orders');
    }

    // Get single order
    async getOrder(id) {
        return await this.request(`/orders/${id}`);
    }

    // Create order
    async createOrder(orderData) {
        return await this.request('/orders', {
            method: 'POST',
            body: JSON.stringify(orderData)
        });
    }

    // Update order status (admin)
    async updateOrderStatus(id, status) {
        return await this.request(`/orders/${id}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status })
        });
    }

    // ==================== CART ====================

    // Get cart
    async getCart() {
        return await this.request('/cart');
    }

    // Add to cart
    async addToCart(productId, quantity = 1) {
        return await this.request('/cart', {
            method: 'POST',
            body: JSON.stringify({ productId, quantity })
        });
    }

    // Update cart item
    async updateCartItem(productId, quantity) {
        return await this.request(`/cart/${productId}`, {
            method: 'PUT',
            body: JSON.stringify({ quantity })
        });
    }

    // Remove from cart
    async removeFromCart(productId) {
        return await this.request(`/cart/${productId}`, {
            method: 'DELETE'
        });
    }

    // Clear cart
    async clearCart() {
        return await this.request('/cart', {
            method: 'DELETE'
        });
    }

    // ==================== WISHLIST ====================

    // Get wishlist
    async getWishlist() {
        return await this.request('/wishlist');
    }

    // Add to wishlist
    async addToWishlist(productId) {
        return await this.request('/wishlist', {
            method: 'POST',
            body: JSON.stringify({ productId })
        });
    }

    // Remove from wishlist
    async removeFromWishlist(productId) {
        return await this.request(`/wishlist/${productId}`, {
            method: 'DELETE'
        });
    }

    // ==================== PAYMENT ====================

    // Process payment
    async processPayment(paymentData) {
        return await this.request('/payment', {
            method: 'POST',
            body: JSON.stringify(paymentData)
        });
    }

    // Get payment status
    async getPaymentStatus(orderId) {
        return await this.request(`/payment/status/${orderId}`);
    }

    // ==================== UPLOAD ====================

    // Upload image
    async uploadImage(file) {
        const formData = new FormData();
        formData.append('image', file);

        return await fetch(`${this.baseUrl}/upload`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.token}`
            },
            body: formData
        });
    }

    // ==================== ADMIN ====================

    // Get admin dashboard stats
    async getAdminStats() {
        return await this.request('/admin/stats');
    }

    // Get all users (admin)
    async getUsers() {
        return await this.request('/admin/users');
    }

    // Update user role (admin)
    async updateUserRole(userId, role) {
        return await this.request(`/admin/users/${userId}/role`, {
            method: 'PUT',
            body: JSON.stringify({ role })
        });
    }
}

// Create singleton instance
const api = new SilveraAPI();

// Export for use in other scripts
window.SilveraAPI = api;
