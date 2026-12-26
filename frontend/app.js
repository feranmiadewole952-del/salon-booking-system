
const API_URL = 'https://salon-booking-system-rg30.onrender.com';

let token = localStorage.getItem('salonToken') || '';
let currentUser = JSON.parse(localStorage.getItem('salonUser') || 'null');

const getHeaders = () => ({
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
});

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            ...getHeaders(),
            ...options.headers
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || 'Something went wrong');
    }

    return data;
}

// SHOW LOGIN OR REGISTER FORM
function showAuth(type) {
    const modal = document.getElementById('auth-modal');
    const title = document.getElementById('auth-title');
    const nameContainer = document.getElementById('name-container');
    const submitButton = document.getElementById('auth-submit');
    const switchAuth = document.getElementById('switch-auth');

    modal.classList.remove('hidden');

    if (type === 'register') {
        title.textContent = 'Register';
        nameContainer.classList.remove('hidden');
        document.getElementById('auth-name').required = true;
        submitButton.textContent = 'Register';

        switchAuth.innerHTML = `Already have an account?
            <button type="button" onclick="showAuth('login')">Login</button>`;
    } else {
        title.textContent = 'Login';
        nameContainer.classList.add('hidden');
        document.getElementById('auth-name').required = false;
        submitButton.textContent = 'Login';

        switchAuth.innerHTML = `Don't have an account?
            <button type="button" onclick="showAuth('register')">Register</button>`;
    }

    document.getElementById('auth-message').textContent = '';
    document.getElementById('auth-form').reset();
}

function closeAuth() {
    document.getElementById('auth-modal').classList.add('hidden');
}

// REGISTER CUSTOMER
async function register(name, email, password) {
    return await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password })
    });
}

// LOGIN CUSTOMER
async function login(email, password) {
    const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
    });

    token = data.token;
    currentUser = data.user;

    localStorage.setItem('salonToken', token);
    localStorage.setItem('salonUser', JSON.stringify(currentUser));

    updateNavigation();
    closeAuth();

    await loadServices();
    await loadBookings();

    alert(`Welcome, ${currentUser.name}!`);
}

// HANDLE AUTH FORM
document.getElementById('auth-form').addEventListener('submit', async function(event) {
    event.preventDefault();

    const name = document.getElementById('auth-name').value.trim();
    const email = document.getElementById('auth-email').value.trim();
    const password = document.getElementById('auth-password').value;

    const isRegistering =
        !document.getElementById('name-container').classList.contains('hidden');

    const message = document.getElementById('auth-message');
    const button = document.getElementById('auth-submit');

    try {
        button.disabled = true;
        message.textContent = 'Please wait...';

        if (isRegistering) {
            await register(name, email, password);

            message.textContent = 'Registration successful! Please log in.';

            setTimeout(() => showAuth('login'), 1200);
        } else {
            await login(email, password);
        }

    } catch (error) {
        message.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

// LOGOUT
function logout() {
    token = '';
    currentUser = null;

    localStorage.removeItem('salonToken');
    localStorage.removeItem('salonUser');

    updateNavigation();

    document.getElementById('services-list').innerHTML =
        '<p>Please log in to view available services.</p>';

    document.getElementById('bookings-list').innerHTML =
        '<p>Please log in to view your bookings.</p>';

    document.getElementById('service').innerHTML =
        '<option value="">Choose a service</option>';

    alert('You have logged out.');
}

// UPDATE NAVIGATION
function updateNavigation() {
    const loggedIn = Boolean(token);

    document.getElementById('login-btn').classList.toggle('hidden', loggedIn);
    document.getElementById('register-btn').classList.toggle('hidden', loggedIn);
    document.getElementById('logout-btn').classList.toggle('hidden', !loggedIn);
}

// LOAD SERVICES
async function loadServices() {
    const container = document.getElementById('services-list');
    const select = document.getElementById('service');

    if (!token) {
        container.innerHTML = '<p>Please log in to view available services.</p>';
        return;
    }

    try {
        container.innerHTML = '<p>Loading services...</p>';

        const data = await apiRequest('/services');
        const services = data.services || [];

        container.innerHTML = '';
        select.innerHTML = '<option value="">Choose a service</option>';

        if (services.length === 0) {
            container.innerHTML = '<p>No services available yet.</p>';
            return;
        }

        services.forEach(service => {
            const card = document.createElement('div');
            card.className = 'service-card';

            const providerName = service.provider?.name || 'Salon provider';

            card.innerHTML = `
                <h3>${service.name}</h3>
                <p>${service.durationMinutes} minutes</p>
                <p>₦${Number(service.price).toLocaleString()}</p>
                <p>Provider: ${providerName}</p>
            `;

            container.appendChild(card);

            const option = document.createElement('option');
            option.value = service.id;
            option.textContent = service.name;
            option.dataset.provider = service.providerId;

            select.appendChild(option);
        });

    } catch (error) {
        container.innerHTML = `<p>${error.message}</p>`;
    }
}

// UPDATE PROVIDER ID WHEN SERVICE CHANGES
document.getElementById('service').addEventListener('change', function() {
    const selected = this.options[this.selectedIndex];
    const providerInput = document.getElementById('provider');

    if (selected && selected.dataset.provider) {
        providerInput.value = selected.dataset.provider;
    }
});

// FIND AVAILABLE SLOTS
async function findSlots() {
    const providerId = document.getElementById('provider').value;
    const date = document.getElementById('date').value;
    const serviceId = document.getElementById('service').value;

    const slotSelect = document.getElementById('slot');
    const message = document.getElementById('booking-message');

    if (!token) {
        message.textContent = 'Please log in first.';
        return;
    }

    if (!providerId || !date || !serviceId) {
        message.textContent = 'Please select a service, provider and date.';
        return;
    }

    try {
        message.textContent = 'Finding available slots...';
        slotSelect.innerHTML = '<option value="">Loading...</option>';

        const data = await apiRequest(
            `/providers/${providerId}/slots?date=${encodeURIComponent(date)}`
        );

        const slots = (data.slots || []).filter(
            slot => Number(slot.serviceId) === Number(serviceId)
        );

        slotSelect.innerHTML = '<option value="">Choose a time</option>';

        if (slots.length === 0) {
            message.textContent = 'No available slots for this service and date.';
            slotSelect.disabled = true;
            return;
        }

        slots.forEach(slot => {
            const option = document.createElement('option');
            option.value = slot.startAt;
            option.textContent = new Date(slot.startAt).toLocaleTimeString(
                [],
                { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }
            );

            slotSelect.appendChild(option);
        });

        slotSelect.disabled = false;
        message.textContent = `${slots.length} available slots found.`;

    } catch (error) {
        slotSelect.innerHTML = '<option value="">No slots available</option>';
        slotSelect.disabled = true;
        message.textContent = error.message;
    }
}

// CREATE BOOKING
document.getElementById('booking-form').addEventListener('submit', async function(event) {
    event.preventDefault();

    const serviceId = document.getElementById('service').value;
    const startAt = document.getElementById('slot').value;
    const message = document.getElementById('booking-message');

    if (!token) {
        message.textContent = 'Please log in first.';
        return;
    }

    if (!serviceId || !startAt) {
        message.textContent = 'Please select a service and available time.';
        return;
    }

    try {
        message.textContent = 'Creating your booking...';

        const data = await apiRequest('/bookings', {
            method: 'POST',
            body: JSON.stringify({ serviceId, startAt })
        });

        message.textContent = data.message || 'Booking successful!';

        this.reset();

        document.getElementById('slot').disabled = true;

        await loadBookings();

    } catch (error) {
        message.textContent = error.message;
    }
});

// LOAD BOOKINGS
async function loadBookings() {
    const container = document.getElementById('bookings-list');

    if (!token) {
        container.innerHTML = '<p>Please log in to view your bookings.</p>';
        return;
    }

    try {
        container.innerHTML = '<p>Loading bookings...</p>';

        const bookings = await apiRequest('/bookings');

        container.innerHTML = '';

        if (!Array.isArray(bookings) || bookings.length === 0) {
            container.innerHTML = '<p>You have no bookings yet.</p>';
            return;
        }

        bookings.forEach(booking => {
            const card = document.createElement('div');
            card.className = 'booking-card';

            card.innerHTML = `
                <h3>${booking.service?.name || 'Salon service'}</h3>
                <p>Provider: ${booking.provider?.name || 'Provider'}</p>
                <p>Date: ${new Date(booking.startAt).toLocaleDateString()}</p>
                <p>Time: ${new Date(booking.startAt).toLocaleTimeString()}</p>
                <p>Status: ${booking.status}</p>
                ${['pending', 'confirmed'].includes(booking.status)
                    ? `<button type="button" onclick="cancelBooking(${booking.id})">Cancel Booking</button>`
                    : ''}
            `;

            container.appendChild(card);
        });

    } catch (error) {
        container.innerHTML = `<p>${error.message}</p>`;
    }
}

// CANCEL BOOKING
async function cancelBooking(id) {
    if (!confirm('Are you sure you want to cancel this booking?')) {
        return;
    }

    try {
        const data = await apiRequest(`/bookings/${id}/cancel`, {
            method: 'PATCH'
        });

        alert(data.message || 'Booking cancelled.');
        await loadBookings();

    } catch (error) {
        alert(error.message);
    }
}

// INITIAL PAGE SETUP
document.addEventListener('DOMContentLoaded', function() {
    updateNavigation();

    if (token) {
        loadServices();
        loadBookings();
    }
});

// Mobile navigation
const menuToggle = document.getElementById('menu-toggle');
const navLinks = document.getElementById('nav-links');

if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
        navLinks.classList.toggle('active');
    });

    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            navLinks.classList.remove('active');
        });
    });
}
