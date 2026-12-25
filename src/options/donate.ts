import {
  BUY_ME_A_COFFEE_URL,
  CRYPTO_OPTIONS,
  GITHUB_SPONSORS_URL,
} from "../shared/donate";
import { byId, copyText } from "./dom";

function image(name: string, size: number, alt = ""): HTMLImageElement {
  const img = document.createElement("img");
  img.src = `../donate/${name}.svg`;
  img.width = img.height = size;
  img.alt = alt;
  return img;
}

export function initDonate(): void {
  byId<HTMLAnchorElement>("coffeeLink").href = BUY_ME_A_COFFEE_URL;
  byId<HTMLAnchorElement>("sponsorsLink").href = GITHUB_SPONSORS_URL;

  const list = byId("cryptoList");
  for (const coin of CRYPTO_OPTIONS) {
    const card = document.createElement("article");
    card.className = "crypto-card";

    const text = document.createElement("div");
    text.className = "crypto-text";
    const title = document.createElement("h4");
    title.append(image(coin.id, 26), `${coin.name} `);
    const symbol = document.createElement("span");
    symbol.textContent = coin.symbol;
    title.append(symbol);
    const network = document.createElement("p");
    network.className = "row-desc";
    network.textContent = coin.network;
    const address = document.createElement("code");
    address.textContent = coin.address;
    const actions = document.createElement("div");
    actions.className = "button-row";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "btn";
    copy.textContent = "Copy address";
    copy.addEventListener("click", () => {
      void copyText(coin.address, `${coin.name} address`);
    });
    actions.append(copy);
    if (coin.metamaskUrl) {
      const link = document.createElement("a");
      link.className = "btn metamask";
      link.href = coin.metamaskUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.append(image("metamask", 18), "Pay with MetaMask");
      actions.append(link);
    }
    text.append(title, network, address, actions);

    const qr = image(`qr-${coin.id}`, 104, `QR code of the ${coin.name} address`);
    qr.className = "qr";
    card.append(text, qr);
    list.append(card);
  }
}
