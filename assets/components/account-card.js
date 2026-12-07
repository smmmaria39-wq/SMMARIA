
// assets/components/account-card.js

export function createAccountCard(account, onSelect) {
    const card = document.createElement('div');
    card.className = 'account-card card';

    // Format followers number (e.g., 12500 -> 12.5k)
    const formatFollowers = (num) => {
        const value = Number(num) || 0;
        if (value >= 1000) return (value / 1000).toFixed(1) + 'k';
        return value;
    };

    const imageUrl = account.imageUrl || account.imageURL || account.image || '';
    const region = account.region || account.country || 'Global';
    const description = account.description || 'No description available.';

    // Account image
    const imageContainer = document.createElement('div');
    imageContainer.className = 'account-card__image';
    imageContainer.style.cssText = `
        width: 100%;
        height: 170px;
        overflow: hidden;
        position: relative;
        border-radius: 8px;
        margin-bottom: 12px;
        background: var(--bg-secondary, #f3f4f6);
        display: flex;
        align-items: center;
        justify-content: center;
    `;

    if (imageUrl) {
        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = `${account.platform || 'Account'} account image`;
        image.loading = 'lazy';
        image.style.cssText = `
            width: 100%;
            height: 100%;
            object-fit: contain;
            display: block;
        `;

        image.onerror = () => {
            image.remove();
            imageContainer.textContent = 'Image unavailable';
        };

        imageContainer.appendChild(image);
    } else {
        imageContainer.textContent = 'No account image';
    }

    // Account header
    const header = document.createElement('div');
    header.className = 'account-card__header';

    const headerInfo = document.createElement('div');

    const platform = document.createElement('div');
    platform.className = 'account-card__platform';
    platform.textContent = account.platform || 'Unknown';

    const username = document.createElement('div');
    username.className = 'account-card__username';
    username.textContent = `@${account.username || 'unknown'}`;

    headerInfo.append(platform, username);

    const badge = document.createElement('span');
    badge.className = 'stock-badge stock-badge--in';
    badge.textContent = 'Available';

    header.append(headerInfo, badge);

    // Account specifications
    const specs = document.createElement('ul');
    specs.className = 'account-card__specs';

    const addSpec = (label, value) => {
        const item = document.createElement('li');
        const labelElement = document.createElement('span');
        const valueElement = document.createElement('strong');

        labelElement.textContent = `${label}:`;
        valueElement.textContent = value;

        item.append(labelElement, valueElement);
        specs.appendChild(item);
    };

    addSpec('Type', account.accountType || 'Standard');
    addSpec('Age', account.accountAge || 'N/A');
    addSpec('Followers', formatFollowers(account.followers));
    addSpec('Region', region);

    // Account description
    const descriptionElement = document.createElement('div');
    descriptionElement.className = 'account-card__description';

    const descriptionTitle = document.createElement('strong');
    descriptionTitle.textContent = 'Description';

    const descriptionText = document.createElement('p');
    descriptionText.textContent = description;

    descriptionElement.append(descriptionTitle, descriptionText);

    // Account footer
    const footer = document.createElement('div');
    footer.className = 'account-card__footer';

    const price = document.createElement('div');
    price.className = 'account-card__price';

    const parsedPrice = Number(account.price);
    price.textContent = `$${Number.isFinite(parsedPrice) ? parsedPrice.toFixed(2) : '0.00'}`;

    const buyButton = document.createElement('button');
    buyButton.className = 'btn btn--primary btn--sm';
    buyButton.type = 'button';
    buyButton.dataset.id = account.id || '';
    buyButton.textContent = 'Buy Account';

    buyButton.addEventListener('click', (e) => {
        e.preventDefault();
        onSelect(account);
    });

    footer.append(price, buyButton);

    // Assemble card
    card.append(imageContainer, header, specs, descriptionElement, footer);

    return card;
}
