export function formatCurrency(amount) {
    return `₹${Number(amount || 0).toFixed(2)}`;
}

export function formatShortDate(dateValue) {
    if (!dateValue) return 'N/A';
    const parsed = new Date(dateValue);
    return Number.isNaN(parsed.getTime()) ? 'N/A' : parsed.toLocaleDateString();
}

export function formatTime(dateValue) {
    if (!dateValue) return 'N/A';
    const parsed = new Date(dateValue);
    return Number.isNaN(parsed.getTime())
        ? 'N/A'
        : parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatShortDateTime(dateValue) {
    if (!dateValue) return 'N/A';
    const parsed = new Date(dateValue);
    return Number.isNaN(parsed.getTime()) ? 'N/A' : parsed.toLocaleString();
}

export function pluralize(count, singular, plural = `${singular}s`) {
    return `${count} ${count === 1 ? singular : plural}`;
}
