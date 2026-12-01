export function formatIdr(amount) {
    const num = Number(amount || 0);
    return `Rp ${Math.round(num).toLocaleString('id-ID')}`;
}
