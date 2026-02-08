// SilveraV2 Store - State Management
// Uses home.html template as authenticated user's main dashboard

class SilveraStore {
    constructor() {
        this.state = {
            // User state
            user: null,
            token: localStorage.getItem('silvera_token'),
            isAuthenticated: false,
            isAdmin: false,

            // Cart state
            cart: JSON.parse(localStorage.getItem('silvera_cart') || '[]'),

            // Wishlist state
            wishlist: JSON.parse(localStorage.getItem('silvera_wishlist') || '[]'),

            // Products state
            products: [],
            productsLoading: false,

            // Categories state
            categories: [],
            categoriesLoading: false,

            // Orders state
            orders: [],
            ordersLoading: false,

            // UI state
            currentPage: 'landing',
            theme: localStorage.getItem('silvera_dark_mode') === 'true' ? 'dark' : 'light',

            // Search state
            searchQuery: '',
            searchResults: [],

            // Filter state
            activeCategory: null,
            sortBy: 'newest',

            // Checkout state
            checkoutData: null
        };

        this.listeners = new Map();
        this.initializeFromStorage();
    }

    // Initialize from storage
    initializeFromStorage() {
        // Check if user is logged in
        if (this.state.token) {
            this.state.isAuthenticated = true;
        }

        // Load theme
        if (this.state.theme === 'dark') {
            document.body.classList.add('dark-theme');
        }
    }

    // Get state
    getState() {
        return { ...this.state };
    }

    // Set state
    setState(updates) {
        const oldState = { ...this.state };
        this.state = { ...this.state, ...updates };
        this.notifyListeners(oldState, this.state);
    }

    // Subscribe to state changes
    subscribe(key, callback) {
        if (!this.listeners.has(key)) {
            this.listeners.set(key, []);
        }
        this.listeners.get(key).push(callback);

        // Return unsubscribe function
        return () => {
            const callbacks = this.listeners.get(key);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        };
    }

    // Notify listeners
    notifyListeners(oldState, newState) {
        this.listeners.forEach((callbacks, key) => {
            if (oldState[key] !== newState[key]) {
                callbacks.forEach(callback => callback(newState[key], oldState[key]));
            }
        });
    }

    // ==================== USER ACTIONS ====================

    setUser(user) {
        this.setState({
            user,
            isAuthenticated: !!user,
            isAdmin: user?.role === 'admin'
        });
        this.saveToStorage();
    }

    setToken(token) {
        this.setState({
            token,
            isAuthenticated: !!token
        });
        localStorage.setItem('silvera_token', token);
    }

    logout() {
        this.setState({
            user: null,
            token: null,
            isAuthenticated: false,
            isAdmin: false
        });
        localStorage.removeItem('silvera_token');
    }

    // ==================== CART ACTIONS ====================

    addToCart(product) {
        const existingIndex = this.state.cart.findIndex(item => item.id === product.id);

        if (existingIndex > -1) {
            const newCart = [...this.state.cart];
            newCart[existingIndex].quantity += 1;
            this.setState({ cart: newCart });
        } else {
            this.setState({
                cart: [...this.state.cart, { ...product, quantity: 1 }]
            });
        }

        this.saveCartToStorage();
    }

    removeFromCart(productId) {
        const newCart = this.state.cart.filter(item => item.id !== productId);
        this.setState({ cart: newCart });
        this.saveCartToStorage();
    }

    updateCartQuantity(productId, quantity) {
        if (quantity <= 0) {
            this.removeFromCart(productId);
            return;
        }

        const newCart = this.state.cart.map(item =>
            item.id === productId ? { ...item, quantity } : item
        );
        this.setState({ cart: newCart });
        this.saveCartToStorage();
    }

    clearCart() {
        this.setState({ cart: [] });
        this.saveCartToStorage();
    }

    getCartTotal() {
        return this.state.cart.reduce(
            (total, item) => total + (item.price * item.quantity),
            0
        );
    }

    getCartItemCount() {
        return this.state.cart.reduce(
            (count, item) => count + item.quantity,
            0
        );
    }

    saveCartToStorage() {
        localStorage.setItem('silvera_cart', JSON.stringify(this.state.cart));
    }

    // ==================== WISHLIST ACTIONS ====================

    addToWishlist(product) {
        const existing = this.state.wishlist.find(item => item.id === product.id);

        if (existing) {
            return false; // Already in wishlist
        }

        this.setState({
            wishlist: [...this.state.wishlist, product]
        });

        this.saveWishlistToStorage();
        return true;
    }

    removeFromWishlist(productId) {
        const newWishlist = this.state.wishlist.filter(item => item.id !== productId);
        this.setState({ wishlist: newWishlist });
        this.saveWishlistToStorage();
    }

    isInWishlist(productId) {
        return this.state.wishlist.some(item => item.id === productId);
    }

    saveWishlistToStorage() {
        localStorage.setItem('silvera_wishlist', JSON.stringify(this.state.wishlist));
    }

    // ==================== PRODUCTS ACTIONS ====================

    setProducts(products) {
        this.setState({ products });
    }

    setProductsLoading(loading) {
        this.setState({ productsLoading: loading });
    }

    getFilteredProducts() {
        let filtered = [...this.state.products];

        // Filter by category
        if (this.state.activeCategory) {
            filtered = filtered.filter(
                p => p.category === this.state.activeCategory
            );
        }

        // Sort
        switch (this.state.sortBy) {
            case 'price-low':
                filtered.sort((a, b) => a.price - b.price);
                break;
            case 'price-high':
                filtered.sort((a, b) => b.price - a.price);
                break;
            case 'name':
                filtered.sort((a, b) => a.name.localeCompare(b.name));
                break;
            case 'newest':
            default:
                filtered.sort((a, b) => b.id - a.id);
        }

        return filtered;
    }

    // ==================== CATEGORIES ACTIONS ====================

    setCategories(categories) {
        this.setState({ categories });
    }

    setCategoriesLoading(loading) {
        this.setState({ categoriesLoading: loading });
    }

    // ==================== ORDERS ACTIONS ====================

    setOrders(orders) {
        this.setState({ orders });
    }

    setOrdersLoading(loading) {
        this.setState({ ordersLoading: loading });
    }

    addOrder(order) {
        this.setState({
            orders: [order, ...this.state.orders]
        });
    }

    // ==================== UI ACTIONS ====================

    setCurrentPage(page) {
        this.setState({ currentPage: page });
    }

    setTheme(theme) {
        this.setState({ theme });
        localStorage.setItem('silvera_dark_mode', theme === 'dark');

        if (theme === 'dark') {
            document.body.classList.add('dark-theme');
        } else {
            document.body.classList.remove('dark-theme');
        }
    }

    toggleTheme() {
        const newTheme = this.state.theme === 'light' ? 'dark' : 'light';
        this.setTheme(newTheme);
    }

    // ==================== SEARCH ACTIONS ====================

    setSearchQuery(query) {
        this.setState({ searchQuery: query });

        if (query.length >= 2) {
            const results = this.state.products.filter(p =>
                p.name.toLowerCase().includes(query.toLowerCase())
            );
            this.setState({ searchResults: results });
        } else {
            this.setState({ searchResults: [] });
        }
    }

    clearSearch() {
        this.setState({
            searchQuery: '',
            searchResults: []
        });
    }

    // ==================== FILTER ACTIONS ====================

    setActiveCategory(category) {
        this.setState({ activeCategory: category });
    }

    setSortBy(sortBy) {
        this.setState({ sortBy });
    }

    // ==================== CHECKOUT ACTIONS ====================

    setCheckoutData(data) {
        this.setState({ checkoutData: data });
    }

    clearCheckoutData() {
        this.setState({ checkoutData: null });
    }

    // ==================== STORAGE ====================

    saveToStorage() {
        localStorage.setItem('silvera_token', this.state.token || '');
        this.saveCartToStorage();
        this.saveWishlistToStorage();
    }

    // ==================== COMPUTED ====================

    getCartSummary() {
        const subtotal = this.getCartTotal();
        const shipping = subtotal > 500 ? 0 : 50;
        const tax = subtotal * 0.12;
        const total = subtotal + shipping + tax;

        return { subtotal, shipping, tax, total };
    }

    getProductById(id) {
        return this.state.products.find(p => p.id === id);
    }

    getCategoryById(id) {
        return this.state.categories.find(c => c.id === id);
    }

    getOrderById(id) {
        return this.state.orders.find(o => o.id === id);
    }
}

// Create singleton instance
const store = new SilveraStore();

// Export for use in other scripts
window.SilveraStore = store;
