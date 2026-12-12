// photos.js - Emoji mela Real Photo overlay pannum
// Photo illana emoji appadiye irukkum

const PRODUCT_PHOTOS = {
    "rose": "/images/rose.jpg",
    "tulip": "/images/tulip.jpg",
    "peony": "/images/peony.jpg",
    "daisy": "/images/daisy.jpg",
    "lavender": "/images/lavender.jpg",
    "cactus": "/images/cactus.jpg",
    "sunflower": "/images/sunflower.jpg",
    "giftbox": "/images/giftbox.jpg"
};

function addPhotos() {
    const cards = document.querySelectorAll('.product-card, .card');
    cards.forEach(card => {
        const text = card.textContent.toLowerCase();
        for (let key in PRODUCT_PHOTOS) {
            if (text.includes(key)) {
                const emojiEl = card.querySelector('.emoji, .product-emoji');
                if (emojiEl && !card.querySelector('img.product-photo')) {
                    const img = document.createElement('img');
                    img.src = PRODUCT_PHOTOS[key];
                    img.className = 'product-photo';
                    img.style.width = '100%';
                    img.style.height = '160px';
                    img.style.objectFit = 'cover';
                    img.style.borderRadius = '12px';
                    img.onerror = () => img.remove();
                    emojiEl.replaceWith(img);
                }
                break;
            }
        }
    });
}

// Page load aana odane + konjam late ahum run pannu
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(addPhotos, 500);
    setTimeout(addPhotos, 1500);
});