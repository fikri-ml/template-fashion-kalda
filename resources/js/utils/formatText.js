export function titleCase(value) {
    if (!value) {
        return '';
    }

    return String(value)
        .toLowerCase()
        .replace(/(^|[\s\-/(])([a-z])/g, (_, prefix, character) => `${prefix}${character.toUpperCase()}`);
}

export function labelize(value) {
    if (!value) {
        return '';
    }

    return titleCase(String(value).replace(/_/g, ' '));
}
