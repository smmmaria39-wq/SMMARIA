
// ===============================================
// Refill Module
// ===============================================

import { api } from '../utils/api.js';
import { $ } from '../utils/helpers.js';
import { showToast } from '../components/toast.js';
import { formatDate } from '../utils/formatter.js';

export default async function initRefill() {
    const form = $('.form-card form');
    if (!form) return;

    const orderIdInput = $('#refillOrderId');
    const submitBtn = form.querySelector('button[type="submit"]');

    if (!orderIdInput) {
        console.error('Missing #refillOrderId input');
        return;
    }

    // Auto-fill order ID from URL
    const urlParams = new URLSearchParams(window.location.search);

    if (urlParams.get('order')) {
        orderIdInput.value = urlParams.get('order');
    }

    // Load refill history
    await fetchRefillHistory();

    // Handle refill submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const orderId = orderIdInput.value.trim();

        if (!orderId) {
            showToast('Please enter your Order ID', 'error');
            return;
        }

        // Loading state
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting...';
        }

        try {
            // Only send the SMMARIA order ID.
            // The backend retrieves the original link and supplier order ID.
            await api.requestRefill(orderId);

            showToast('Refill request submitted successfully!', 'success');

            form.reset();

            // Remove URL parameters after successful submission
            window.history.replaceState(
                {},
                document.title,
                window.location.pathname
            );

            // Refresh refill history
            await fetchRefillHistory();

        } catch (error) {
            showToast(
                error.message || 'Failed to submit refill request.',
                'error'
            );

        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Submit Refill Request';
            }
        }
    });
}

// ===============================================
// Fetch Refill History
// ===============================================

async function fetchRefillHistory() {
    const tbody = $('#refillHistoryBody');

    if (!tbody) {
        console.error('Missing #refillHistoryBody in HTML');
        return;
    }

    tbody.innerHTML = `
        <tr>
            <td colspan="5" class="text-center text-muted">
                Loading refill history...
            </td>
        </tr>
    `;

    try {
        const response = await api.getRefills();

        const refills = Array.isArray(response?.data)
            ? response.data
            : [];

        if (refills.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center text-muted">
                        No refill requests yet.
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = refills.map(r => {
            const status = String(r.status || '').toLowerCase();

            let statusClass = 'badge--default';

            if (['approved', 'completed', 'complete', 'success', 'successful'].includes(status)) {
                statusClass = 'badge--success';
            } else if (['rejected', 'failed', 'cancelled', 'canceled'].includes(status)) {
                statusClass = 'badge--danger';
            } else if (['pending', 'processing', 'in progress'].includes(status)) {
                statusClass = 'badge--primary';
            }

            const shortLink = r.link
                ? (r.link.length > 30
                    ? r.link.substring(0, 30) + '...'
                    : r.link)
                : '—';

            const formattedDate = r.createdAt
                ? formatDate(r.createdAt)
                : '—';

            const escapeHTML = (value) => String(value ?? '').replace(/[&<>"']/g, char => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#039;'
            })[char]);

            return `
                <tr>
                    <td>#${escapeHTML(r.id?.substring(0, 8) || 'N/A')}</td>
                    <td>${escapeHTML(r.orderId || 'N/A')}</td>
                    <td title="${escapeHTML(r.link || '')}">
                        ${escapeHTML(shortLink)}
                    </td>
                    <td>
                        <span class="badge ${statusClass}">
                            ${escapeHTML(r.status || '—')}
                        </span>
                    </td>
                    <td class="text-muted">
                        ${escapeHTML(formattedDate)}
                    </td>
                </tr>
            `;
        }).join('');

    } catch (error) {
        console.error('Failed to load refill history:', error);

        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="text-center text-danger">
                    Failed to load refill history.
                </td>
            </tr>
        `;
    }
}
