
// ===============================================
// Orders Module
// ===============================================

import { api } from '../utils/api.js';
import { $ } from '../utils/helpers.js';
import { formatCurrency } from '../modules/currency.js';
import { formatDate } from '../utils/formatter.js';

let serviceMap = {};
let currentOrders = [];
let refillTimer = null;

const REFILL_WAIT_TIME = 24 * 60 * 60 * 1000;

export default async function initOrders() {
    const tbody = $('.datatable tbody');
    if (!tbody) return;

    // Prevent duplicate countdown timers
    if (refillTimer) {
        clearInterval(refillTimer);
        refillTimer = null;
    }

    try {
        const [ordersRes, servicesRes] = await Promise.all([
            api.getOrders(),
            api.getServices()
        ]);

        currentOrders = ordersRes.data || [];
        const services = servicesRes.data || [];

        services.forEach(s => {
            serviceMap[s.id] = {
                name: s.name,
                supplierServiceId: s.supplierServiceId
            };
        });

        renderOrders();

        // Listen for currency changes to re-render charges
        window.addEventListener('currencyChanged', renderOrders);

        // Update refill countdown every second
        refillTimer = setInterval(updateRefillCountdowns, 1000);

    } catch (error) {
        tbody.innerHTML = `
            <tr>
                <td colspan="12" class="text-center text-danger">
                    Failed to load orders. Please try again later.
                </td>
            </tr>
        `;

        console.error('Failed to load orders:', error);
    }

    function renderOrders() {
        if (currentOrders.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="12" class="text-center text-muted">
                        No orders found. Place your first order from the New Order page!
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = currentOrders.map(order => {
            const serviceData = serviceMap[order.serviceId] || {
                name: `ID: ${order.serviceId?.substring(0, 8)}`,
                supplierServiceId: 'N/A'
            };

            const serviceName = serviceData.name;
            const supplierServiceId = serviceData.supplierServiceId || 'N/A';

            const shortName = serviceName.length > 25
                ? serviceName.substring(0, 25) + '...'
                : serviceName;

            // Calculate order progress
            let progress = 0;

            if (order.status === 'completed') {
                progress = 100;
            } else if (
                order.status === 'partial' ||
                order.status === 'canceled'
            ) {
                const delivered = order.quantity - (order.remains || 0);
                progress = order.quantity > 0
                    ? (delivered / order.quantity) * 100
                    : 0;
            } else if (
                order.status === 'processing' ||
                order.status === 'in_progress'
            ) {
                if (
                    order.remains !== undefined &&
                    order.quantity > 0
                ) {
                    const delivered = order.quantity - order.remains;
                    progress = (delivered / order.quantity) * 100;
                    progress = Math.max(0, Math.min(99, progress));
                } else {
                    progress = 40;
                }
            } else if (order.status === 'pending') {
                progress = 0;
            }

            const remainsCount = order.remains || 0;

            const remainsClass = remainsCount > 0
                ? 'text-danger font-weight-bold'
                : 'text-muted';

            // Refill becomes available 24 hours after order creation
            const createdAt = new Date(order.createdAt).getTime();
            const refillAvailableAt = createdAt + REFILL_WAIT_TIME;
            const refillAllowed = Number.isFinite(createdAt) &&
                Date.now() >= refillAvailableAt;

            // Cancellation eligibility
            const cancellableStatuses = [
                'pending',
                'processing',
                'in_progress'
            ];

            const canCancel =
                order.cancel === true &&
                cancellableStatuses.includes(order.status) &&
                order.cancelStatus !== 'processing' &&
                order.refundProcessed !== true;

            const cancelButton = canCancel
                ? `
                    <button
                        class="btn btn--outline btn--sm cancel-btn"
                        data-order-id="${order.id}"
                        type="button">
                        Cancel
                    </button>
                `
                : '';

            const refillButton = `
                <button
                    class="btn btn--outline btn--sm refill-btn"
                    data-order-id="${order.id}"
                    data-link="${order.link || ''}"
                    data-created-at="${Number.isFinite(createdAt) ? createdAt : ''}"
                    ${refillAllowed ? '' : 'disabled'}>
                    Refill
                </button>

                <small
                    class="refill-countdown"
                    data-created-at="${Number.isFinite(createdAt) ? createdAt : ''}">
                    ${getRefillCountdown(createdAt)}
                </small>
            `;

            return `
                <tr>
                    <td>#${order.id?.substring(0, 8) || 'N/A'}</td>

                    <td title="${serviceName}">
                        ${shortName}
                    </td>

                    <td>
                        <a
                            href="new-order.html?id=${order.serviceId}"
                            class="service-id-link"
                            title="Re-order this service">
                            ${supplierServiceId}
                        </a>
                    </td>

                    <td>
                        <a
                            href="${order.link}"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="text-link">
                            View Link
                        </a>
                    </td>

                    <td>${order.quantity?.toLocaleString() || 0}</td>

                    <td>${order.start_count?.toLocaleString() || 0}</td>

                    <td class="${remainsClass}">
                        ${remainsCount.toLocaleString()}
                    </td>

                    <td>${formatCurrency(order.charge)}</td>

                    <td>
                        <span class="badge badge--${order.status}">
                            ${order.status}
                        </span>
                    </td>

                    <td>
                        <div class="progress-bar">
                            <div
                                class="progress-bar__fill"
                                style="width: ${progress.toFixed(0)}%;">
                            </div>
                        </div>
                    </td>

                    <td>${formatDate(order.createdAt)}</td>

                    <td>
                        <div class="order-action-buttons">
                            ${refillButton}
                            ${cancelButton}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        // Refill button events
        document.querySelectorAll('.refill-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.disabled) return;

                const orderId = btn.dataset.orderId;
                const link = btn.dataset.link;

                window.location.href =
                    `refill.html?order=${encodeURIComponent(orderId)}&link=${encodeURIComponent(link)}`;
            });
        });

        // Cancel button events
        document.querySelectorAll('.cancel-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const orderId = btn.dataset.orderId;

                const confirmed = window.confirm(
                    'Are you sure you want to cancel this order? ' +
                    'If the supplier accepts the cancellation, the order will be refunded.'
                );

                if (!confirmed) return;

                btn.disabled = true;
                btn.textContent = 'Cancelling...';

                try {
                    await api.cancelOrder(orderId);

                    alert('Order cancellation was successful.');

                    // Reload orders to get the latest status
                    const response = await api.getOrders();
                    currentOrders = response.data || [];

                    renderOrders();

                } catch (error) {
                    console.error('Order cancellation failed:', error);

                    alert(
                        error?.message ||
                        'Unable to cancel this order. Please try again later.'
                    );

                    btn.disabled = false;
                    btn.textContent = 'Cancel';
                }
            });
        });

        updateRefillCountdowns();
    }

    // Calculate and display the remaining refill waiting time
    function getRefillCountdown(createdAt) {
        if (!Number.isFinite(createdAt)) {
            return 'Date unavailable';
        }

        const availableAt = createdAt + REFILL_WAIT_TIME;
        const remaining = availableAt - Date.now();

        if (remaining <= 0) {
            return 'Refill available';
        }

        const totalSeconds = Math.floor(remaining / 1000);

        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        return `Available in ${hours}h ${minutes}m ${seconds}s`;
    }

    // Refresh countdowns without re-rendering the entire table
    function updateRefillCountdowns() {
        document.querySelectorAll('.refill-countdown').forEach(countdown => {
            const createdAt = Number(countdown.dataset.createdAt);

            const button = countdown.parentElement.querySelector('.refill-btn');

            if (!Number.isFinite(createdAt)) {
                countdown.textContent = 'Date unavailable';

                if (button) button.disabled = true;
                return;
            }

            const availableAt = createdAt + REFILL_WAIT_TIME;
            const isAvailable = Date.now() >= availableAt;

            countdown.textContent = getRefillCountdown(createdAt);

            if (button) {
                button.disabled = !isAvailable;
            }
        });
    }
}
