export function formatCurrency(amount) {
    return `₹${Number(amount || 0).toFixed(2)}`;
}

export function formatShortDate(dateValue) {
    if (!dateValue) return 'N/A';
    return new Date(dateValue).toLocaleDateString();
}

export function formatTime(dateValue) {
    if (!dateValue) return 'N/A';
    return new Date(dateValue).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function pluralize(count, singular, plural = `${singular}s`) {
    return `${count} ${count === 1 ? singular : plural}`;
}
