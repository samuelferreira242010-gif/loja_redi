const REDIRECT_FEE = 0.51;
const PIX_PAYLOAD_TEMPLATE = "00020126580014BR.GOV.BCB.PIX0136ef303c07-7e05-4d5b-8a9c-aba04ac818cd5204000053039865802BR5925Samuel Ferreira de Macedo6009SAO PAULO621405100juGb2LI6K6304";

// Cadastre os produtos aqui. Faça upload das fotos junto com o site e use o caminho
// da imagem, o preço como número e o link de afiliado completo.
const products = [
  // {
  //   name: "Nome do produto",
  //   category: "Eletrônicos",
  //   price: 99.90,
  //   redirectFee: 0.51,
  //   description: "Descrição do produto.",
  //   images: ["images/produto-1.jpg", "images/produto-2.jpg"],
  //   link: "https://www.mercadolivre.com.br/..."
  // }
  {
     name: "Fone Ouvido Bluetooth Kaidi Branco",
     category: "Eletrônicos",
     price: 44.98,
     redirectFee: 0.42,
     images: ["./fonekd1.jpg", "./fonekd2.jpg"],
     link: "https://meli.la/2t9MRo6",
     description: "Possui Bluetooth 5.1 para uma conexão rápida e estável, formato in-ear que proporciona isolamento acústico, estojo de carregamento para maior praticidade, microfone embutido para chamadas com clareza e design ergonômico que garante conforto durante o uso. Conta também com tecnologia TWS, oferecendo uma experiência totalmente sem fio."
   },
   {
    name: "O Boticário Clash Desodorante Colônia 100ml",
    category: "Perfumaria",
    price: 157.97,
    redirectFee: 0.43,
    images: ["./clash1.jpg", "./clash2.jpg"],
    link: "https://meli.la/2gxpcDT",
    description:  "O perfume possui 100 mL e não é recarregável. Pertence à família olfativa Fougère Aquoso, ideal para homens modernos, com notas de carambola, pimenta e vetiver. Oferece um frescor potente, com duração aproximada de 8 horas. Seu frasco de vidro transparente apresenta um design icônico com detalhes em relevo. Além disso, é cruelty free e vegano, sem testes em animais. Lançado em 2025, foi criado pelo master perfumista Dominique Ropion."
   }
];

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const productGrid = document.getElementById("product-grid");
const paymentDialog = document.getElementById("payment-dialog");
const pixCode = document.getElementById("pix-code");
const pixQrImage = document.getElementById("pix-qr-image");
const paymentStatus = document.getElementById("payment-status");
const confirmPaymentButton = document.getElementById("confirm-payment");
let selectedProduct = null;
let selectedPixPayload = "";
let redirectTimer = null;

function getRedirectFee(product) {
  const fee = product.redirectFee === undefined ? REDIRECT_FEE : product.redirectFee;
  if (!Number.isFinite(fee) || fee <= 0) {
    throw new Error(`Configure redirectFee como um número maior que zero no produto "${product.name}".`);
  }
  return fee;
}

function calculatePixCrc(payload) {
  let crc = 0xFFFF;
  for (let index = 0; index < payload.length; index += 1) {
    crc ^= payload.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function buildPixPayload(fee) {
  const amount = fee.toFixed(2);
  const amountLength = String(amount.length).padStart(2, "0");
  const payload = PIX_PAYLOAD_TEMPLATE.replace("5802BR", `54${amountLength}${amount}5802BR`);
  return `${payload}${calculatePixCrc(payload)}`;
}

function renderPixQr(payload) {
  const qr = qrcode(0, "M");
  qr.addData(payload);
  qr.make();
  const image = makeElement("img");
  image.src = qr.createDataURL(5, 2);
  image.alt = "QR code PIX com o valor deste produto";
  pixQrImage.replaceChildren(image);
}

function safeHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderProducts(filter) {
  productGrid.replaceChildren();
  const normalizedFilter = (filter || "").trim().toLocaleLowerCase("pt-BR");
  const visibleProducts = products.filter((product) => {
    const content = `${product.name} ${product.category} ${product.description}`.toLocaleLowerCase("pt-BR");
    return !normalizedFilter || content.includes(normalizedFilter);
  });

  if (visibleProducts.length === 0) {
    const message = products.length === 0
      ? "Adicione produtos ao array products no arquivo script.js para exibi-los aqui."
      : "Nenhum produto encontrado.";
    productGrid.append(makeElement("p", "empty-products", message));
    return;
  }

  visibleProducts.forEach((product) => {
    const card = makeElement("article", "product-card");
    const imageArea = makeElement("div", "product-image");
    const imageValues = Array.isArray(product.images) ? product.images : [product.image];
    const imageUrls = imageValues.map(safeImageUrl).filter(Boolean);
    if (imageUrls.length > 0) {
      imageArea.append(createProductGallery(imageUrls, product.name));
    } else {
      imageArea.append(makeElement("span", "no-photo", "Foto indisponível"));
    }

    const info = makeElement("div", "product-info");
    info.append(makeElement("span", "product-category", product.category));
    info.append(makeElement("h3", "", product.name));
    info.append(makeElement("p", "product-description", product.description));
    info.append(makeElement("div", "product-price", money.format(product.price)));

    let fee = REDIRECT_FEE;
    let feeIsValid = true;
    try {
      fee = getRedirectFee(product);
    } catch (error) {
      feeIsValid = false;
      console.error(error);
    }
    const button = makeElement(
      "button",
      "buy-button",
      feeIsValid ? `Pagar ${money.format(fee)} e abrir link` : "Corrija redirectFee no script.js"
    );
    button.type = "button";
    button.disabled = !feeIsValid;
    button.addEventListener("click", () => openPayment(product));
    info.append(button);
    card.append(imageArea, info);
    productGrid.append(card);
  });
}

function createProductGallery(imageUrls, productName) {
  const hasMultipleImages = imageUrls.length > 1;
  const gallery = makeElement("div", `product-gallery ${hasMultipleImages ? "multiple" : "single"}`);
  const photos = imageUrls.map((imageUrl, index) => {
    const image = makeElement("img", "gallery-photo");
    image.src = imageUrl;
    image.alt = hasMultipleImages ? `${productName} - foto ${index + 1}` : productName;
    image.loading = "lazy";
    image.hidden = index !== 0;
    return image;
  });
  gallery.append(...photos);

  if (hasMultipleImages) {
    let activeIndex = 0;
    const counter = makeElement("span", "gallery-count", `1 / ${photos.length}`);
    const updateGallery = (step) => {
      activeIndex = (activeIndex + step + photos.length) % photos.length;
      photos.forEach((photo, index) => {
        photo.hidden = index !== activeIndex;
      });
      counter.textContent = `${activeIndex + 1} / ${photos.length}`;
    };
    const previous = makeElement("button", "gallery-arrow previous", "‹");
    previous.type = "button";
    previous.setAttribute("aria-label", "Foto anterior");
    previous.addEventListener("click", () => updateGallery(-1));
    const next = makeElement("button", "gallery-arrow next", "›");
    next.type = "button";
    next.setAttribute("aria-label", "Próxima foto");
    next.addEventListener("click", () => updateGallery(1));
    gallery.append(previous, next, counter);
  }
  return gallery;
}

function safeImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value, window.location.href);
    const isWebUrl = url.protocol === "https:" || url.protocol === "http:";
    const isLocalFile = url.protocol === "file:" && window.location.protocol === "file:";
    return isWebUrl || isLocalFile ? url.href : "";
  } catch {
    return "";
  }
}

function openPayment(product) {
  const fee = getRedirectFee(product);
  selectedProduct = product;
  selectedPixPayload = buildPixPayload(fee);
  pixCode.value = selectedPixPayload;
  document.getElementById("payment-product").textContent = product.name;
  document.getElementById("payment-amount").textContent = money.format(fee);
  paymentStatus.textContent = "";
  confirmPaymentButton.disabled = false;
  confirmPaymentButton.textContent = "Já paguei — continuar";
  try {
    renderPixQr(selectedPixPayload);
  } catch (error) {
    pixQrImage.replaceChildren();
    paymentStatus.textContent = "Não foi possível gerar o QR. Use o PIX copia e cola abaixo.";
    console.error("Falha ao gerar o QR do PIX:", error);
  }
  paymentDialog.showModal();
}

document.getElementById("close-payment").addEventListener("click", () => {
  if (redirectTimer) {
    window.clearTimeout(redirectTimer);
    redirectTimer = null;
  }
  confirmPaymentButton.disabled = false;
  paymentDialog.close();
});

paymentDialog.addEventListener("cancel", () => {
  if (redirectTimer) {
    window.clearTimeout(redirectTimer);
    redirectTimer = null;
  }
  confirmPaymentButton.disabled = false;
});

document.getElementById("copy-pix").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(selectedPixPayload);
    paymentStatus.textContent = "Código PIX copiado.";
  } catch (error) {
    pixCode.focus();
    pixCode.select();
    const copied = document.execCommand("copy");
    if (copied) {
      paymentStatus.textContent = "Código PIX copiado.";
    } else {
      paymentStatus.textContent = "Não foi possível copiar automaticamente. Selecione e copie o código acima.";
      console.error("Falha ao copiar o código PIX:", error);
    }
  }
});

confirmPaymentButton.addEventListener("click", () => {
  if (!selectedProduct || redirectTimer) return;
  const productUrl = safeHttpUrl(selectedProduct.link);
  if (!productUrl) {
    paymentStatus.textContent = "O link deste produto está inválido. Avise o responsável pela loja.";
    return;
  }

  confirmPaymentButton.disabled = true;
  let secondsRemaining = 2;
  confirmPaymentButton.textContent = `Abrindo em ${secondsRemaining}...`;
  paymentStatus.textContent = "O site não verificou o pagamento. O link será aberto em 2 segundos.";

  redirectTimer = window.setInterval(() => {
    secondsRemaining -= 1;
    if (secondsRemaining > 0) {
      confirmPaymentButton.textContent = `Abrindo em ${secondsRemaining}...`;
      return;
    }
    window.clearInterval(redirectTimer);
    redirectTimer = null;
    window.location.assign(productUrl);
  }, 1000);
});

document.getElementById("search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  renderProducts(document.getElementById("search-input").value);
  document.getElementById("ofertas").scrollIntoView({ behavior: "smooth" });
});

document.querySelectorAll(".category").forEach((button) => {
  button.addEventListener("click", () => {
    renderProducts(button.dataset.category);
    document.getElementById("ofertas").scrollIntoView({ behavior: "smooth" });
  });
});

document.getElementById("view-all").addEventListener("click", () => {
  document.getElementById("search-input").value = "";
  renderProducts("");
});

renderProducts("");
