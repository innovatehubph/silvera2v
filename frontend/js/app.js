// SilveraV2 - Main Application JavaScript
// Uses home.html template as authenticated user's main dashboard

// API Configuration
const API_BASE_URL = 'http://localhost:3852/api';

// Application State
let appState = {
    user: null,
    token: localStorage.getItem('silvera_token'),
    cart: JSON.parse(localStorage.getItem('silvera_cart') || '[]'),
    wishlist: JSON.parse(localStorage.getItem('silvera_wishlist') || '[]'),
    products: [],
    categories: [],
    orders: [],
    currentPage: 'landing',
    isAdmin: false
};

// Initialize Application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

async function initializeApp() {
    showLoader();

    try {
        // Load initial data
        await Promise.all([
            loadCategories(),
            loadProducts()
        ]);

        // Check authentication status
        if (appState.token) {
            await checkAuth();
        }

        // Initialize UI components
        initializeSidenav();
        initializeSliders();
        initializeTheme();

        // Hide loader
        hideLoader();

        // Update UI based on auth state
        updateAuthUI();

    } catch (error) {
        console.error('Initialization error:', error);
        hideLoader();
        showToast('Failed to initialize application', 'error');
    }
}

// Authentication Functions
async function checkAuth() {
    try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
            headers: {
                'Authorization': `Bearer ${appState.token}`
            }
        });

        if (response.ok) {
            const data = await response.json();
            appState.user = data.user;
            appState.isAdmin = data.user?.role === 'admin';
            updateAuthUI();
        } else {
            // Token invalid, clear storage
            logout();
        }
    } catch (error) {
        console.error('Auth check error:', error);
    }
}

async function handleLogin(event) {
    event.preventDefault();

    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (response.ok) {
            appState.token = data.token;
            appState.user = data.user;
            appState.isAdmin = data.user?.role === 'admin';
            localStorage.setItem('silvera_token', data.token);

            // Close modal
            const modal = bootstrap.Modal.getInstance(document.getElementById('login-modal'));
            if (modal) modal.hide();

            updateAuthUI();
            showToast('Welcome back!', 'success');

            // Navigate to dashboard
            showPage('dashboard');
        } else {
            showToast(data.error || 'Login failed', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showToast('Login failed. Please try again.', 'error');
    }
}

async function handleRegister(event) {
    event.preventDefault();

    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;

    try {
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (response.ok) {
            appState.token = data.token;
            appState.user = data.user;
            localStorage.setItem('silvera_token', data.token);

            // Close modal
            const modal = bootstrap.Modal.getInstance(document.getElementById('register-modal'));
            if (modal) modal.hide();

            updateAuthUI();
            showToast('Account created successfully!', 'success');

            // Navigate to dashboard
            showPage('dashboard');
        } else {
            showToast(data.error || 'Registration failed', 'error');
        }
    } catch (error) {
        console.error('Registration error:', error);
        showToast('Registration failed. Please try again.', 'error');
    }
}

function logout() {
    appState.user = null;
    appState.token = null;
    appState.isAdmin = false;
    localStorage.removeItem('silvera_token');

    updateAuthUI();
    goHome();
    showToast('Logged out successfully', 'success');
}

// UI Update Functions
function updateAuthUI() {
    const authButtons = document.getElementById('auth-buttons');
    const userMenu = document.getElementById('user-menu');
    const userGreeting = document.getElementById('user-greeting');
    const sidenavAuth = document.getElementById('sidenav-auth');
    const sidenavLogout = document.getElementById('sidenav-logout');
    const sidenavUsername = document.getElementById('sidenav-username');
    const sidenavAdmin = document.getElementById('sidenav-admin');

    if (appState.user) {
        // User is logged in
        authButtons.style.display = 'none';
        userMenu.style.display = 'block';
        userGreeting.textContent = `Hi! ${appState.user.name || 'User'}`;

        sidenavAuth.style.display = 'none';
        sidenavLogout.style.display = 'block';
        sidenavUsername.textContent = `Hi! ${appState.user.name || 'User'}`;

        // Show admin link if user is admin
        if (appState.isAdmin) {
            sidenavAdmin.style.display = 'block';
        } else {
            sidenavAdmin.style.display = 'none';
        }

        // Update footer profile link
        const footerProfileLink = document.getElementById('footer-profile-link');
        if (footerProfileLink) {
            footerProfileLink.style.display = 'block';
        }

    } else {
        // User is not logged in
        authButtons.style.display = 'block';
        userMenu.style.display = 'none';

        sidenavAuth.style.display = 'block';
        sidenavLogout.style.display = 'none';
        sidenavUsername.textContent = 'Hi! Guest';
        sidenavAdmin.style.display = 'none';

        // Hide footer profile link
        const footerProfileLink = document.getElementById('footer-profile-link');
        if (footerProfileLink) {
            footerProfileLink.style.display = 'none';
        }
    }

    // Update cart and wishlist counts
    updateCartCount();
    updateWishlistCount();
}

// Navigation Functions
function goHome() {
    showPage('landing');
}

function showPage(pageName) {
    // Hide all pages
    document.querySelectorAll('.page-section').forEach(page => {
        page.classList.remove('active');
    });

    // Show requested page
    const page = document.getElementById(`${pageName}-page`);
    if (page) {
        page.classList.add('active');
    }

    // Update current page
    appState.currentPage = pageName;

    // Update footer navigation
    updateFooterNav(pageName);

    // Load page data
    loadPageData(pageName);

    // Scroll to top
    window.scrollTo(0, 0);
}

function updateFooterNav(pageName) {
    document.querySelectorAll('.page-footer .nav-link').forEach(link => {
        link.classList.remove('active');
    });

    const activeLink = document.querySelector(`.page-footer .nav-link[onclick*="${pageName}"]`);
    if (activeLink) {
        activeLink.classList.add('active');
    }
}

function loadPageData(pageName) {
    switch(pageName) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'products':
            renderProducts(appState.products);
            break;
        case 'categories':
            renderCategories();
            break;
        case 'cart':
            renderCart();
            break;
        case 'wishlist':
            renderWishlist();
            break;
        case 'orders':
            loadOrders();
            break;
        case 'checkout':
            renderCheckout();
            break;
        case 'admin':
            loadAdminData();
            break;
    }
}

// Data Loading Functions
async function loadCategories() {
    try {
        const response = await fetch(`${API_BASE_URL}/categories`);
        if (response.ok) {
            appState.categories = await response.json();
            renderCategoryFilter();
        }
    } catch (error) {
        console.error('Failed to load categories:', error);
        // Use mock data
        appState.categories = [
            { id: 'men', name: 'Men', image: 'assets/images/category/01.webp' },
            { id: 'women', name: 'Women', image: 'assets/images/category/02.webp' },
            { id: 'kids', name: 'Kids', image: 'assets/images/category/03.webp' },
            { id: 'sale', name: 'On Sales', image: 'assets/images/category/04.webp' }
        ];
    }
}

async function loadProducts() {
    try {
        const response = await fetch(`${API_BASE_URL}/products`);
        if (response.ok) {
            appState.products = await response.json();
        } else {
            throw new Error('Failed to load products');
        }
    } catch (error) {
        console.error('Failed to load products:', error);
        // Use mock data
        appState.products = getMockProducts();
    }

    // Render products on landing page
    renderProducts(appState.products.slice(0, 8), 'landing-products');
    renderProducts(appState.products.slice(0, 6), 'dashboard-featured-products');
}

function getMockProducts() {
    return [
        { id: 1, name: 'Denim Shirts', price: 1299, oldPrice: 1599, category: 'men', image: 'assets/images/trending/01.webp', rating: 4.5, reviews: 128 },
        { id: 2, name: 'Casual Shirts', price: 899, oldPrice: 1199, category: 'men', image: 'assets/images/trending/02.webp', rating: 4.3, reviews: 89 },
        { id: 3, name: 'Women Tops', price: 749, oldPrice: 999, category: 'women', image: 'assets/images/trending/03.webp', rating: 4.7, reviews: 256 },
        { id: 4, name: 'Women Shirts', price: 899, category: 'women', image: 'assets/images/trending/04.webp', rating: 4.4, reviews: 167 },
        { id: 5, name: 'Women Jeans', price: 1499, oldPrice: 1899, category: 'women', image: 'assets/images/trending/05.webp', rating: 4.6, reviews: 312 },
        { id: 6, name: 'Nightwear', price: 699, category: 'women', image: 'assets/images/trending/06.webp', rating: 4.2, reviews: 78 },
        { id: 7, name: 'Women Heels', price: 1899, oldPrice: 2299, category: 'shoes', image: 'assets/images/trending-shoes/01.webp', rating: 4.5, reviews: 145 },
        { id: 8, name: 'Sports Shoes', price: 2499, category: 'shoes', image: 'assets/images/trending-shoes/02.webp', rating: 4.8, reviews: 423 },
        { id: 9, name: 'Leather Shoes', price: 2999, oldPrice: 3499, category: 'shoes', image: 'assets/images/trending-shoes/03.webp', rating: 4.6, reviews: 234 },
        { id: 10, name: 'Sneakers', price: 2199, category: 'shoes', image: 'assets/images/trending-shoes/04.webp', rating: 4.4, reviews: 189 },
        { id: 11, name: 'Women Caps', price: 399, category: 'accessories', image: 'assets/images/accessories/01.webp', rating: 4.1, reviews: 56 },
        { id: 12, name: 'Men Belts', price: 599, category: 'accessories', image: 'assets/images/accessories/02.webp', rating: 4.3, reviews: 89 }
    ];
}

// Render Functions
function renderProducts(products, containerId = 'all-products') {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (products.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="bi bi-box-seam"></i>
                <h4>No products found</h4>
                <p>Try adjusting your search or filter criteria</p>
            </div>
        `;
        return;
    }

    container.innerHTML = products.map(product => `
        <div class="col d-flex">
            <div class="card rounded-3 w-100 product-card">
                <div class="product-img-wrapper">
                    <img src="${product.image}" class="img-fluid" alt="${product.name}" 
                         onerror="this.src='https://via.placeholder.com/300x300?text=${encodeURIComponent(product.name)}'">
                    <div class="product-actions">
                        <button onclick="addToWishlist(${product.id})" title="Add to Wishlist">
                            <i class="bi bi-heart"></i>
                        </button>
                        <button onclick="quickView(${product.id})" title="Quick View">
                            <i class="bi bi-eye"></i>
                        </button>
                        <button onclick="addToCart(${product.id})" title="Add to Cart">
                            <i class="bi bi-bag"></i>
                        </button>
                    </div>
                </div>
                <div class="card-body text-center">
                    <p class="mb-0 fw-bold product-title">${product.name}</p>
                    <p class="mb-0 product-price">
                        ₱${product.price.toLocaleString()}
                        ${product.oldPrice ? `<span class="old-price">₱${product.oldPrice.toLocaleString()}</span>` : ''}
                    </p>
                    <div class="ratings small">
                        ${renderStars(product.rating)}
                        <span class="text-muted">(${product.reviews})</span>
                    </div>
                </div>
            </div>
        </div>
    `).join('');
}

function renderStars(rating) {
    let stars = '';
    for (let i = 1; i <= 5; i++) {
        if (i <= Math.floor(rating)) {
            stars += '<i class="bi bi-star-fill text-warning"></i>';
        } else if (i - 0.5 <= rating) {
            stars += '<i class="bi bi-star-half text-warning"></i>';
        } else {
            stars += '<i class="bi bi-star text-warning"></i>';
        }
    }
    return stars;
}

function renderCategories() {
    const container = document.getElementById('all-categories');
    if (!container) return;

    container.innerHTML = appState.categories.map(category => `
        <div class="col-6 col-md-3">
            <div class="card rounded-3 w-100 hover-lift" style="cursor: pointer;" onclick="filterByCategory('${category.id}')">
                <img src="${category.image}" class="card-img-top" alt="${category.name}" 
                     onerror="this.style.display='none';this.parentElement.innerHTML='<div style=\"background:linear-gradient(135deg,#6366f1,#8b5cf6);padding:40px 20px;text-align:center;color:white;\"><i class=\"bi bi-grid\" style=\"font-size:3rem;\"></i><div class=\"card-body text-center\"><p class=\"mb-0 fw-bold text-white\">${category.name}</p></div></div>';">
                <div class="card-body text-center">
                    <p class="mb-0 fw-bold">${category.name}</p>
                </div>
            </div>
        </div>
    `).join('');
}

function renderCategoryFilter() {
    const filter = document.getElementById('category-filter');
    if (!filter) return;

    filter.innerHTML = `
        <option value="">All Categories</option>
        ${appState.categories.map(cat => 
            `<option value="${cat.id}">${cat.name}</option>`
        ).join('')}
    `;
}

// Cart Functions
function addToCart(productId) {
    const product = appState.products.find(p => p.id === productId);
    if (!product) return;

    const existingItem = appState.cart.find(item => item.id === productId);

    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        appState.cart.push({ ...product, quantity: 1 });
    }

    saveCart();
    updateCartCount();
    showToast(`${product.name} added to cart`, 'success');
}

function removeFromCart(productId) {
    appState.cart = appState.cart.filter(item => item.id !== productId);
    saveCart();
    updateCartCount();
    renderCart();
    showToast('Item removed from cart', 'success');
}

function updateCartQuantity(productId, change) {
    const item = appState.cart.find(item => item.id === productId);
    if (item) {
        item.quantity += change;
        if (item.quantity <= 0) {
            removeFromCart(productId);
        } else {
            saveCart();
            updateCartCount();
            renderCart();
        }
    }
}

function saveCart() {
    localStorage.setItem('silvera_cart', JSON.stringify(appState.cart));
}

function updateCartCount() {
    const count = appState.cart.reduce((sum, item) => sum + item.quantity, 0);

    document.getElementById('cart-count').textContent = count;
    document.getElementById('cart-count').style.display = count > 0 ? 'block' : 'none';

    const sidebarCount = document.getElementById('sidebar-cart-count');
    if (sidebarCount) sidebarCount.textContent = count;
}

function toggleCart() {
    const sidebar = document.getElementById('cart-sidebar');
    sidebar.classList.toggle('open');
    renderCartSidebar();
}

function renderCart() {
    const container = document.getElementById('cart-items');
    if (!container) return;

    if (appState.cart.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="bi bi-cart"></i>
                <h4>Your cart is empty</h4>
                <p>Start shopping to add items to your cart</p>
                <button class="btn btn-primary" onclick="showPage('products')">Shop Now</button>
            </div>
        `;
        updateCartTotals();
        return;
    }

    container.innerHTML = appState.cart.map(item => `
        <div class="cart-item d-flex gap-3 mb-3 pb-3 border-bottom">
            <img src="${item.image}" alt="${item.name}" style="width: 80px; height: 80px; object-fit: cover; border-radius: 8px;" 
                 onerror="this.src='https://via.placeholder.com/80?text=${encodeURIComponent(item.name)}'">
            <div class="flex-grow-1">
                <h6 class="mb-1">${item.name}</h6>
                <p class="mb-1 text-primary fw-bold">₱${item.price.toLocaleString()}</p>
                <div class="d-flex align-items-center gap-2">
                    <button class="btn btn-sm btn-outline-secondary" onclick="updateCartQuantity(${item.id}, -1)">-</button>
                    <span>${item.quantity}</span>
                    <button class="btn btn-sm btn-outline-secondary" onclick="updateCartQuantity(${item.id}, 1)">+</button>
                    <button class="btn btn-sm btn-outline-danger ms-auto" onclick="removeFromCart(${item.id})">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>
            </div>
        </div>
    `).join('');

    updateCartTotals();
}

function renderCartSidebar() {
    const container = document.getElementById('cart-sidebar-items');
    if (!container) return;

    if (appState.cart.length === 0) {
        container.innerHTML = `
            <div class="empty-state p-4">
                <i class="bi bi-cart"></i>
                <p>Your cart is empty</p>
            </div>
        `;
        document.getElementById('sidebar-cart-total').textContent = '₱0';
        return;
    }

    container.innerHTML = appState.cart.map(item => `
        <div class="cart-item d-flex gap-3 mb-3">
            <img src="${item.image}" alt="${item.name}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px;">
            <div class="flex-grow-1">
                <h6 class="mb-1 small">${item.name}</h6>
                <p class="mb-0 text-primary">₱${item.price.toLocaleString()} x ${item.quantity}</p>
            </div>
            <button class="btn btn-sm btn-outline-danger" onclick="removeFromCart(${item.id})">
                <i class="bi bi-x"></i>
            </button>
        </div>
    `).join('');

    const total = appState.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    document.getElementById('sidebar-cart-total').textContent = `₱${total.toLocaleString()}`;
}

function updateCartTotals() {
    const subtotal = appState.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shipping = subtotal > 500 ? 0 : 50;
    const tax = subtotal * 0.12;
    const total = subtotal + shipping + tax;

    document.getElementById('cart-subtotal').textContent = `₱${subtotal.toLocaleString()}`;
    document.getElementById('cart-shipping').textContent = shipping === 0 ? 'FREE' : `₱${shipping.toLocaleString()}`;
    document.getElementById('cart-tax').textContent = `₱${tax.toLocaleString()}`;
    document.getElementById('cart-total').textContent = `₱${total.toLocaleString()}`;
}

// Wishlist Functions
function addToWishlist(productId) {
    if (!appState.user) {
        showToast('Please sign in to add items to wishlist', 'warning');
        showLoginModal();
        return;
    }

    const product = appState.products.find(p => p.id === productId);
    if (!product) return;

    const existingItem = appState.wishlist.find(item => item.id === productId);

    if (existingItem) {
        showToast('Item already in wishlist', 'warning');
        return;
    }

    appState.wishlist.push(product);
    saveWishlist();
    updateWishlistCount();
    showToast(`${product.name} added to wishlist`, 'success');
}

function removeFromWishlist(productId) {
    appState.wishlist = appState.wishlist.filter(item => item.id !== productId);
    saveWishlist();
    updateWishlistCount();
    renderWishlist();
    showToast('Item removed from wishlist', 'success');
}

function saveWishlist() {
    localStorage.setItem('silvera_wishlist', JSON.stringify(appState.wishlist));
}

function updateWishlistCount() {
    const count = appState.wishlist.length;

    const badge = document.getElementById('wishlist-count');
    if (badge) {
        badge.textContent = count;
        badge.style.display = count > 0 ? 'block' : 'none';
    }
}

function renderWishlist() {
    const container = document.getElementById('all-wishlist');
    if (!container) return;

    if (appState.wishlist.length === 0) {
        container.innerHTML = `
            <div class="empty-state col-12">
                <i class="bi bi-heart"></i>
                <h4>Your wishlist is empty</h4>
                <p>Save items you love to your wishlist</p>
                <button class="btn btn-primary" onclick="showPage('products')">Browse Products</button>
            </div>
        `;
        return;
    }

    renderProducts(appState.wishlist, 'all-wishlist');
}

// Dashboard Functions
function loadDashboardData() {
    // Update stats
    document.getElementById('stat-orders').textContent = appState.orders.length;
    document.getElementById('stat-wishlist').textContent = appState.wishlist.length;
    document.getElementById('stat-cart').textContent = appState.cart.reduce((sum, item) => sum + item.quantity, 0);
    document.getElementById('stat-categories').textContent = appState.categories.length;

    // Render featured products
    renderProducts(appState.products.slice(0, 4), 'dashboard-featured-products');

    // Render recent orders
    renderRecentOrders();
}

function renderRecentOrders() {
    const container = document.getElementById('dashboard-recent-orders');
    if (!container) return;

    if (appState.orders.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="bi bi-bag"></i>
                <h4>No orders yet</h4>
                <p>Start shopping to see your orders here</p>
            </div>
        `;
        return;
    }

    const recentOrders = appState.orders.slice(0, 3);
    container.innerHTML = recentOrders.map(order => `
        <div class="card rounded-3 mb-3">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-center mb-2">
                    <h6 class="mb-0">Order #${order.id}</h6>
                    <span class="badge ${getStatusBadgeClass(order.status)}">${order.status}</span>
                </div>
                <p class="text-muted mb-2">${order.date}</p>
                <p class="mb-0 fw-bold">₱${order.total.toLocaleString()}</p>
            </div>
        </div>
    `).join('');
}

function getStatusBadgeClass(status) {
    switch(status.toLowerCase()) {
        case 'delivered': return 'bg-success';
        case 'shipped': return 'bg-info';
        case 'processing': return 'bg-warning';
        case 'cancelled': return 'bg-danger';
        default: return 'bg-secondary';
    }
}

// Orders Functions
async function loadOrders() {
    const container = document.getElementById('all-orders');
    if (!container) return;

    if (!appState.user) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="bi bi-bag"></i>
                <h4>Please sign in to view your orders</h4>
                <button class="btn btn-primary" onclick="showLoginModal()">Sign In</button>
            </div>
        `;
        return;
    }

    // Use mock orders for now
    const mockOrders = [
        { id: 'ORD-001', date: '2026-02-05', status: 'Delivered', total: 2499, items: 2 },
        { id: 'ORD-002', date: '2026-02-03', status: 'Shipped', total: 1899, items: 1 },
        { id: 'ORD-003', date: '2026-02-01', status: 'Processing', total: 3299, items: 3 }
    ];

    appState.orders = mockOrders;

    container.innerHTML = mockOrders.map(order => `
        <div class="card rounded-3 mb-3">
            <div class="card-body">
                <div class="d-flex justify-content-between align-items-center mb-3">
                    <div>
                        <h5 class="mb-1">Order #${order.id}</h5>
                        <p class="text-muted mb-0">${order.date}</p>
                    </div>
                    <span class="badge ${getStatusBadgeClass(order.status)} fs-6">${order.status}</span>
                </div>
                <div class="d-flex justify-content-between align-items-center">
                    <span>${order.items} items</span>
                    <span class="fw-bold">₱${order.total.toLocaleString()}</span>
                </div>
                <div class="mt-3">
                    <button class="btn btn-outline-primary btn-sm" onclick="viewOrderDetails('${order.id}')">View Details</button>
                    ${order.status === 'Delivered' ? '<button class="btn btn-outline-secondary btn-sm ms-2">Write Review</button>' : ''}
                </div>
            </div>
        </div>
    `).join('');
}

// Checkout Functions
function renderCheckout() {
    if (!appState.user) {
        showToast('Please sign in to checkout', 'warning');
        showLoginModal();
        return;
    }

    if (appState.cart.length === 0) {
        showPage('products');
        showToast('Your cart is empty', 'warning');
        return;
    }

    // Pre-fill user info
    if (appState.user) {
        document.getElementById('shipping-name').value = appState.user.name || '';
        document.getElementById('shipping-email').value = appState.user.email || '';
        document.getElementById('shipping-phone').value = appState.user.phone || '';
    }

    // Render checkout items
    const container = document.getElementById('checkout-items');
    container.innerHTML = appState.cart.map(item => `
        <div class="d-flex gap-3 mb-3 pb-3 border-bottom">
            <img src="${item.image}" alt="${item.name}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px;">
            <div class="flex-grow-1">
                <h6 class="mb-1">${item.name}</h6>
                <p class="mb-0 text-muted">Qty: ${item.quantity} x ₱${item.price.toLocaleString()}</p>
            </div>
            <span class="fw-bold">₱${(item.price * item.quantity).toLocaleString()}</span>
        </div>
    `).join('');

    // Update totals
    const subtotal = appState.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const shipping = subtotal > 500 ? 0 : 50;
    const tax = subtotal * 0.12;
    const total = subtotal + shipping + tax;

    document.getElementById('checkout-subtotal').textContent = `₱${subtotal.toLocaleString()}`;
    document.getElementById('checkout-shipping').textContent = shipping === 0 ? 'FREE' : `₱${shipping.toLocaleString()}`;
    document.getElementById('checkout-tax').textContent = `₱${tax.toLocaleString()}`;
    document.getElementById('checkout-total').textContent = `₱${total.toLocaleString()}`;
}

async function placeOrder() {
    if (!appState.user) {
        showToast('Please sign in to place an order', 'warning');
        showLoginModal();
        return;
    }

    if (appState.cart.length === 0) {
        showToast('Your cart is empty', 'warning');
        return;
    }

    const name = document.getElementById('shipping-name').value;
    const email = document.getElementById('shipping-email').value;
    const phone = document.getElementById('shipping-phone').value;
    const address = document.getElementById('shipping-address').value;
    const city = document.getElementById('shipping-city').value;
    const postal = document.getElementById('shipping-postal').value;

    if (!name || !email || !phone || !address) {
        showToast('Please fill in all required fields', 'warning');
        return;
    }

    try {
        const orderData = {
            items: appState.cart.map(item => ({
                productId: item.id,
                quantity: item.quantity
            })),
            shippingAddress: { name, email, phone, address, city, postal },
            billingAddress: { name, email, phone, address, city, postal },
            paymentMethod: document.querySelector('input[name="payment"]:checked').value,
            notes: ''
        };

        const response = await fetch('/api/orders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('silvera_token')}`
            },
            body: JSON.stringify(orderData)
        });

        if (response.ok) {
            const result = await response.json();
            appState.cart = [];
            saveCart();
            updateCartCount();
            showToast('Order placed successfully!', 'success');
            showPage('orders');
        } else {
            const error = await response.json();
            showToast(error.error || 'Failed to place order', 'error');
        }
    } catch (error) {
        console.error('Order error:', error);
        showToast('Failed to place order. Please try again.', 'error');
    }
}


// Admin Functions
function loadAdminData() {
    if (!appState.isAdmin) {
        showToast('Access denied', 'error');
        showPage('dashboard');
        return;
    }

    // Update admin stats
    document.getElementById('admin-total-sales').textContent = '₱' + (appState.orders.reduce((sum, o) => sum + o.total, 0) || 15420).toLocaleString();
    document.getElementById('admin-total-orders').textContent = appState.orders.length || 12;
    document.getElementById('admin-total-products').textContent = appState.products.length;
    document.getElementById('admin-total-users').textContent = 156;

    // Render admin products table
    renderAdminProducts();
}

function renderAdminProducts() {
    const container = document.getElementById('admin-products-table');
    if (!container) return;

    container.innerHTML = appState.products.map(product => `
        <tr>
            <td>${product.id}</td>
            <td>
                <img src="${product.image}" alt="${product.name}" style="width: 40px; height: 40px; object-fit: cover; border-radius: 4px; margin-right: 10px;">
                ${product.name}
            </td>
            <td>₱${product.price.toLocaleString()}</td>
            <td>${Math.floor(Math.random() * 100) + 10}</td>
            <td>
                <button class="btn btn-sm btn-outline-primary" onclick="editProduct(${product.id})">
                    <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger" onclick="deleteProduct(${product.id})">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// Search and Filter Functions
function handleSearch(query) {
    if (query.length < 2) {
        renderProducts(appState.products.slice(0, 8), 'landing-products');
        return;
    }

    const filtered = appState.products.filter(p => 
        p.name.toLowerCase().includes(query.toLowerCase())
    );

    renderProducts(filtered, 'landing-products');
}

function clearSearch() {
    document.getElementById('global-search').value = '';
    renderProducts(appState.products.slice(0, 8), 'landing-products');
}

function filterByCategory(categoryId) {
    showPage('products');

    const filtered = categoryId 
        ? appState.products.filter(p => p.category === categoryId)
        : appState.products;

    renderProducts(filtered);

    // Update filter dropdown
    document.getElementById('category-filter').value = categoryId;
}

function filterProducts() {
    const category = document.getElementById('category-filter').value;
    const filtered = category 
        ? appState.products.filter(p => p.category === category)
        : appState.products;

    renderProducts(filtered);
}

function sortProducts() {
    const sortBy = document.getElementById('sort-filter').value;
    let sorted = [...appState.products];

    switch(sortBy) {
        case 'price-low':
            sorted.sort((a, b) => a.price - b.price);
            break;
        case 'price-high':
            sorted.sort((a, b) => b.price - a.price);
            break;
        case 'name':
            sorted.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'newest':
        default:
            sorted.sort((a, b) => b.id - a.id);
    }

    renderProducts(sorted);
}

// Modal Functions
function showLoginModal() {
    const modal = new bootstrap.Modal(document.getElementById('login-modal'));
    modal.show();
}

function showRegisterModal() {
    const loginModal = bootstrap.Modal.getInstance(document.getElementById('login-modal'));
    if (loginModal) loginModal.hide();

    const modal = new bootstrap.Modal(document.getElementById('register-modal'));
    modal.show();
}

function closeModal(modalId) {
    const modal = bootstrap.Modal.getInstance(document.getElementById(modalId));
    if (modal) modal.hide();
}

// Utility Functions
function showLoader() {
    document.getElementById('page-loader').classList.remove('hidden');
}

function hideLoader() {
    document.getElementById('page-loader').classList.add('hidden');
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');

    const toast = document.createElement('div');
    toast.className = `toast align-items-center border-0 show fade-in`;
    toast.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">${message}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;

    // Set background color based on type
    switch(type) {
        case 'success':
            toast.classList.add('bg-success', 'text-white');
            break;
        case 'error':
            toast.classList.add('bg-danger', 'text-white');
            break;
        case 'warning':
            toast.classList.add('bg-warning', 'text-dark');
            break;
        default:
            toast.classList.add('bg-primary', 'text-white');
    }

    container.appendChild(toast);

    // Auto remove after 3 seconds
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function showAbout() {
    const aboutSection = document.getElementById('about-section');
    if (aboutSection) {
        aboutSection.scrollIntoView({ behavior: 'smooth' });
    }
}

function showContact() {
    showToast('Contact form coming soon!', 'info');
}

function showFAQ() {
    showToast('FAQ page coming soon!', 'info');
}

function showShipping() {
    showToast('Shipping info coming soon!', 'info');
}

function showReturns() {
    showToast('Returns policy coming soon!', 'info');
}

function showTerms() {
    showToast('Terms & conditions coming soon!', 'info');
}

function quickView(productId) {
    const product = appState.products.find(p => p.id === productId);
    if (!product) return;

    showToast(`Quick view: ${product.name}`, 'info');
}

function navigateToCart() {
    toggleCart();
    showPage('cart');
}

// Initialize UI Components
function initializeSidenav() {
    const sidenav = document.getElementById('sidenav');
    if (sidenav && typeof metisMenu !== 'undefined') {
        new metisMenu(sidenav);
    }
}

function initializeSliders() {
    // Banner slider
    const bannerSlider = document.querySelector('.banner-slider');
    if (bannerSlider && typeof jQuery !== 'undefined' && typeof slick !== 'undefined') {
        jQuery('.banner-slider').slick({
            dots: true,
            infinite: true,
            speed: 500,
            slidesToShow: 1,
            slidesToScroll: 1,
            autoplay: true,
            autoplaySpeed: 3000
        });
    }

    // Review slider
    const reviewSlider = document.querySelector('.review-slider');
    if (reviewSlider && typeof jQuery !== 'undefined' && typeof slick !== 'undefined') {
        jQuery('.review-slider').slick({
            dots: true,
            infinite: true,
            speed: 500,
            slidesToShow: 2,
            slidesToScroll: 1,
            responsive: [
                { breakpoint: 768, settings: { slidesToShow: 1 } }
            ]
        });
    }

    // Sales category slider
    const salesSlider = document.querySelector('.sales-category-slider');
    if (salesSlider && typeof jQuery !== 'undefined' && typeof slick !== 'undefined') {
        jQuery('.sales-category-slider').slick({
            dots: false,
            infinite: true,
            speed: 500,
            slidesToShow: 4,
            slidesToScroll: 1,
            responsive: [
                { breakpoint: 992, settings: { slidesToShow: 3 } },
                { breakpoint: 768, settings: { slidesToShow: 2 } },
                { breakpoint: 576, settings: { slidesToShow: 1 } }
            ]
        });
    }

    // Brands slider
    const brandsSlider = document.querySelector('.brands-slider');
    if (brandsSlider && typeof jQuery !== 'undefined' && typeof slick !== 'undefined') {
        jQuery('.brands-slider').slick({
            dots: false,
            infinite: true,
            speed: 500,
            slidesToShow: 6,
            slidesToScroll: 1,
            autoplay: true,
            autoplaySpeed: 2000,
            responsive: [
                { breakpoint: 992, settings: { slidesToShow: 4 } },
                { breakpoint: 768, settings: { slidesToShow: 3 } },
                { breakpoint: 576, settings: { slidesToShow: 2 } }
            ]
        });
    }

    // Accessories slider
    const accessoriesSlider = document.querySelector('.sales-accessories-slider');
    if (accessoriesSlider && typeof jQuery !== 'undefined' && typeof slick !== 'undefined') {
        jQuery('.sales-accessories-slider').slick({
            dots: false,
            infinite: true,
            speed: 500,
            slidesToShow: 4,
            slidesToScroll: 1,
            responsive: [
                { breakpoint: 992, settings: { slidesToShow: 3 } },
                { breakpoint: 768, settings: { slidesToShow: 2 } },
                { breakpoint: 576, settings: { slidesToShow: 1 } }
            ]
        });
    }
}

function initializeTheme() {
    const darkModeToggle = document.getElementById('DarkMode');
    if (darkModeToggle) {
        darkModeToggle.addEventListener('change', function() {
            document.body.classList.toggle('dark-theme');
            localStorage.setItem('silvera_dark_mode', this.checked);
        });

        // Check saved preference
        if (localStorage.getItem('silvera_dark_mode') === 'true') {
            darkModeToggle.checked = true;
            document.body.classList.add('dark-theme');
        }
    }
}

// Export for use in other scripts
window.SilveraApp = {
    state: appState,
    addToCart,
    addToWishlist,
    showPage,
    logout,
    showToast
};
