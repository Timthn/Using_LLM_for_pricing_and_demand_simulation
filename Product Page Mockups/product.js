const photo = document.querySelector('.photo');
const caption = document.querySelector('figcaption');
const viewButtons = document.querySelectorAll('.thumb');

for (const button of viewButtons) {
  button.addEventListener('click', () => {
    photo.src = button.dataset.photo;
    photo.alt = button.dataset.alt;
    caption.textContent = button.dataset.caption;
    for (const view of viewButtons) {
      view.setAttribute('aria-pressed', String(view === button));
    }
  });
}

const quantity = document.querySelector('#purchase-quantity');
const decrease = document.querySelector('[data-step="-1"]');
const increase = document.querySelector('[data-step="1"]');
let selectedQuantity = 1;

for (const button of [decrease, increase]) {
  button.addEventListener('click', () => {
    selectedQuantity = Math.max(1, Math.min(9, selectedQuantity + Number(button.dataset.step)));
    quantity.value = selectedQuantity;
    decrease.disabled = selectedQuantity === 1;
    increase.disabled = selectedQuantity === 9;
  });
}

const unitPrice = Number(document.querySelector('.price').dataset.price);
const productName = document.querySelector('h1').textContent;
const cartCount = document.querySelector('#cart-count');
const status = document.querySelector('[role="status"]');
const purchaseDialog = document.querySelector('#purchase-dialog');
const dialogTitle = document.querySelector('#purchase-title');
const dialogDetails = document.querySelector('#purchase-details');
let cartQuantity = 0;

function describeOrder(amount) {
  return `${amount} × ${productName} · S$${(unitPrice * amount).toFixed(2)} including delivery`;
}

function showOrder(title, details) {
  dialogTitle.textContent = title;
  dialogDetails.textContent = details;
  purchaseDialog.showModal();
}

document.querySelector('[data-add-cart]').addEventListener('click', () => {
  cartQuantity += selectedQuantity;
  cartCount.textContent = cartQuantity;
  status.textContent = `Added to demo cart. ${describeOrder(cartQuantity)}.`;
});

document.querySelector('[data-open-cart]').addEventListener('click', () => {
  showOrder('Demo cart', cartQuantity ? describeOrder(cartQuantity) : 'Your cart is empty.');
});

document.querySelector('[data-buy-now]').addEventListener('click', () => {
  showOrder('Checkout preview', describeOrder(selectedQuantity));
});

