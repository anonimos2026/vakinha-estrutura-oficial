/**
 * ====================================================================
 * CONFIGURAÇÃO DA CAMPANHA / PÁGINA DE VENDAS
 * ====================================================================
 */
const CONFIG = {
  // Endpoints locais do backend integrado à SelectusPay
  createPaymentEndpoint: "/api/pix/create",
  paymentStatusEndpoint: "/api/pix/status",

  // Meta e valor arrecadado (em Reais)
  goalAmount: 80000,
  raisedAmount: 22457,

  // Título e dados da campanha
  campaignTitle: "A doença tirou de Kauê até a força para tossir. Sua mãe agora luta para não vê-lo voltar ao hospital.",
  campaignAuthor: "Priscila e Kauê",
  campaignLocation: "São Paulo, SP",
  
  // Link de compartilhamento
  shareUrl: window.location.href,
  shareTitle: "Ajude o Kauê | Campanha Solidária Vakinha",
  shareText: "Por favor, conheça e ajude a história do Kauê. Qualquer ajuda faz a diferença!"
};

/**
 * ====================================================================
 * INICIALIZAÇÃO E LÓGICA DA PÁGINA (OTIMIZADO)
 * ====================================================================
 */
document.addEventListener("DOMContentLoaded", () => {
  initCampaignData();
  initVideoPlayer();
  initTabs();
  initFaqAccordion();
  initDonateButtons();
  initPixCheckoutModal();
  initShareButtons();
  initMobileMenu();
  initExitPopup();
});

/**
 * Atualiza os dados da campanha no DOM a partir do CONFIG
 */
function initCampaignData() {
  const displayRaised = document.getElementById("displayRaised");
  const displayGoal = document.getElementById("displayGoal");
  const displayGoalText = document.getElementById("displayGoalText");
  const displayPercent = document.getElementById("displayPercent");
  const progressBarFill = document.getElementById("progressBarFill");

  if (CONFIG.goalAmount && CONFIG.raisedAmount) {
    const percent = Math.min(100, Math.round((CONFIG.raisedAmount / CONFIG.goalAmount) * 100));
    
    if (displayRaised) {
      displayRaised.textContent = formatCurrency(CONFIG.raisedAmount);
    }
    if (displayGoal) {
      displayGoal.textContent = `de ${formatCurrency(CONFIG.goalAmount)}`;
    }
    if (displayGoalText) {
      displayGoalText.textContent = formatCurrency(CONFIG.goalAmount);
    }
    if (displayPercent) {
      displayPercent.textContent = `${percent}%`;
    }
    if (progressBarFill) {
      progressBarFill.style.width = `${percent}%`;
    }
  }
}

/**
 * Formata número em moeda Real (BRL)
 */
function formatCurrency(value) {
  return "R$ " + Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });
}

/**
 * Lê um cookie do navegador pelo nome (ex: _fbp, _fbc, ttclid)
 */
function getCookieValue(name) {
  const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return match ? decodeURIComponent(match[2]) : null;
}

/**
 * Coleta parâmetros UTM e cookies de rastreamento para envio à SelectusPay
 */
function getTrackingParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get("utm_source"),
    utm_medium: params.get("utm_medium"),
    utm_campaign: params.get("utm_campaign"),
    utm_content: params.get("utm_content"),
    utm_term: params.get("utm_term"),
    placement: params.get("placement"),
    fbc: getCookieValue("_fbc") || params.get("fbc"),
    fbp: getCookieValue("_fbp") || params.get("fbp"),
    ttclid: getCookieValue("ttclid") || params.get("ttclid")
  };
}

function formatBrlFromReais(reais) {
  return Number(reais).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL"
  });
}

let pixModalState = {
  baseAmount: 0,
  selectedBumps: new Set(),
  currentTxId: null,
  currentPixCode: "",
  pollTimer: null
};

function openPixCheckout() {
  const modal = document.getElementById("pixCheckoutModal");
  if (!modal) return;
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function stopPixTimers() {
  if (pixModalState.pollTimer) {
    clearInterval(pixModalState.pollTimer);
    pixModalState.pollTimer = null;
  }
}

function resetPixModalView() {
  stopPixTimers();
  pixModalState.currentTxId = null;
  pixModalState.currentPixCode = "";
  const stepForm = document.getElementById("pixStepForm");
  const stepQr = document.getElementById("pixStepQr");
  if (stepForm) stepForm.style.display = "flex";
  if (stepQr) stepQr.style.display = "none";
  const circle = document.getElementById("vkQrStatusCircle");
  const title = document.getElementById("vkQrStatusTitle");
  const sub = document.getElementById("vkQrStatusSub");
  if (circle) circle.classList.remove("confirmed");
  if (title) {
    title.classList.remove("confirmed");
    title.textContent = "PIX Gerado!";
  }
  if (sub) sub.textContent = "Escaneie o QR Code ou copie o código para pagar";
}

function closePixCheckout() {
  const modal = document.getElementById("pixCheckoutModal");
  if (!modal) return;
  modal.classList.remove("open");
  document.body.style.overflow = "";
  resetPixModalView();
}

function initPixCheckoutModal() {
  const modal = document.getElementById("pixCheckoutModal");
  if (!modal) return;

  const btnClose = document.getElementById("btnClosePixModal");
  const stepForm = document.getElementById("pixStepForm");
  const stepQr = document.getElementById("pixStepQr");
  const amountInput = document.getElementById("vkAmountInput");
  const presetButtons = modal.querySelectorAll(".vk-preset-btn");
  const bumpCards = modal.querySelectorAll(".vk-bump-card");
  const summaryBase = document.getElementById("vkSummaryBase");
  const summaryTotal = document.getElementById("vkSummaryTotal");
  const submitBtn = document.getElementById("btnGeneratePix");
  const errorBox = document.getElementById("pixErrorBox");
  const copyPreview = document.getElementById("pixCopyCodePreview");
  const btnCopyPix = document.getElementById("btnCopyPixCode");
  const btnCopyText = document.getElementById("btnCopyPixText");
  const btnBackToForm = document.getElementById("btnBackToPixForm");
  const btnCheckNow = document.getElementById("btnCheckPixNow");

  function getBumpsTotal() {
    let sum = 0;
    pixModalState.selectedBumps.forEach((idx) => {
      const card = bumpCards[idx];
      if (card) sum += Number(card.getAttribute("data-bump-price") || 0);
    });
    return sum;
  }

  function getGrandTotal() {
    return pixModalState.baseAmount + getBumpsTotal();
  }

  function syncAmountUi() {
    amountInput.value = pixModalState.baseAmount === 0
      ? "0,00"
      : pixModalState.baseAmount.toFixed(2).replace(".", ",");
    presetButtons.forEach((btn) => {
      const val = Number(btn.getAttribute("data-preset"));
      btn.classList.toggle("active", val === pixModalState.baseAmount);
    });
    summaryBase.textContent = formatBrlFromReais(pixModalState.baseAmount);
    summaryTotal.textContent = formatBrlFromReais(getGrandTotal());
  }

  function showPixError(msg) {
    errorBox.textContent = msg;
    errorBox.classList.add("show");
  }

  function clearPixError() {
    errorBox.textContent = "";
    errorBox.classList.remove("show");
  }

  function markPaymentConfirmed() {
    stopPixTimers();
    const circle = document.getElementById("vkQrStatusCircle");
    const title = document.getElementById("vkQrStatusTitle");
    const sub = document.getElementById("vkQrStatusSub");
    if (circle) circle.classList.add("confirmed");
    if (title) {
      title.classList.add("confirmed");
      title.textContent = "Pagamento Confirmado! ✅";
    }
    if (sub) sub.textContent = "Seu pagamento foi recebido com sucesso";
    showToast("Pagamento PIX confirmado! ✅");
  }

  async function checkPaymentStatus(manual = false) {
    if (!pixModalState.currentTxId) return;
    try {
      const res = await fetch(`${CONFIG.paymentStatusEndpoint}/${encodeURIComponent(pixModalState.currentTxId)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data.status === "approved") {
        markPaymentConfirmed();
      } else if (data.status === "expired") {
        stopPixTimers();
        showToast("O código PIX expirou. Gere um novo.");
      } else if (manual) {
        showToast("Pagamento ainda pendente. Aguarde alguns instantes.");
      }
    } catch (_) {}
  }

  amountInput.addEventListener("input", () => {
    const digits = amountInput.value.replace(/\D/g, "");
    pixModalState.baseAmount = Number(digits) / 100;
    clearPixError();
    syncAmountUi();
  });

  presetButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      pixModalState.baseAmount = Number(btn.getAttribute("data-preset"));
      clearPixError();
      syncAmountUi();
    });
  });

  bumpCards.forEach((card, idx) => {
    card.addEventListener("click", () => {
      if (pixModalState.selectedBumps.has(idx)) {
        pixModalState.selectedBumps.delete(idx);
        card.classList.remove("active");
      } else {
        pixModalState.selectedBumps.add(idx);
        card.classList.add("active");
      }
      clearPixError();
      syncAmountUi();
    });
  });

  submitBtn.addEventListener("click", async () => {
    clearPixError();
    const totalReais = getGrandTotal();
    if (totalReais < 10) {
      return showPixError("O valor mínimo para contribuição é R$ 10,00.");
    }

    const amountCents = Math.round(totalReais * 100);
    const tracking = getTrackingParams();
    const selectedItems = [];
    if (pixModalState.baseAmount > 0) {
      selectedItems.push({
        title: "Contribuição Campanha Kauê",
        unit_price: Math.round(pixModalState.baseAmount * 100),
        quantity: 1
      });
    }
    pixModalState.selectedBumps.forEach((idx) => {
      const card = bumpCards[idx];
      if (!card) return;
      const label = card.getAttribute("data-bump-label") || "Adicional";
      const priceCents = Math.round(Number(card.getAttribute("data-bump-price") || 0) * 100);
      selectedItems.push({ title: label, unit_price: priceCents, quantity: 1 });
    });

    const payload = {
      amount: amountCents,
      title: `Doação Campanha Kauê - ${formatBrlFromReais(totalReais)}`,
      items: selectedItems,
      ...Object.fromEntries(Object.entries(tracking).filter(([, v]) => Boolean(v)))
    };

    submitBtn.disabled = true;
    submitBtn.textContent = "GERANDO PIX...";

    try {
      const response = await fetch(CONFIG.createPaymentEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok || !data.pix || !data.pix.qr_code) {
        throw new Error(data.message || "Erro ao gerar PIX.");
      }

      pixModalState.currentTxId = data.id;
      pixModalState.currentPixCode = data.pix.qr_code;
      document.getElementById("pixDisplayAmount").textContent = formatBrlFromReais(amountCents / 100);
      copyPreview.textContent = data.pix.qr_code;

      const qrImg = document.getElementById("pixQrImage");
      if (data.pix.qr_code_base64) {
        qrImg.src = data.pix.qr_code_base64.startsWith("data:")
          ? data.pix.qr_code_base64
          : `data:image/png;base64,${data.pix.qr_code_base64}`;
        qrImg.style.display = "block";
      } else {
        qrImg.style.display = "none";
      }

      stepForm.style.display = "none";
      stepQr.style.display = "flex";
      stopPixTimers();
      pixModalState.pollTimer = setInterval(() => checkPaymentStatus(false), 5000);
    } catch (err) {
      showPixError(err.message || "Erro ao gerar PIX. Tente novamente.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "CONTRIBUIR";
    }
  });

  btnCopyPix.addEventListener("click", async () => {
    const code = pixModalState.currentPixCode;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
    } catch (_) {
      copyFallback(code);
    }
    if (btnCopyText) btnCopyText.textContent = "Copiado!";
    showToast("Código PIX copiado!");
    setTimeout(() => {
      if (btnCopyText) btnCopyText.textContent = "Copiar código";
    }, 3000);
  });

  btnBackToForm.addEventListener("click", () => resetPixModalView());
  btnCheckNow.addEventListener("click", () => checkPaymentStatus(true));
  btnClose.addEventListener("click", closePixCheckout);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closePixCheckout();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("open")) closePixCheckout();
  });

  syncAmountUi();
}

/**
 * Inicializa todos os botões de doação da página para abrir o checkout PIX SelectusPay
 */
function initDonateButtons() {
  const donateButtons = [
    document.getElementById("btnOpenDonateSheet"),
    document.getElementById("btnMobileDonate"),
    ...document.querySelectorAll(".donate-button"),
    ...document.querySelectorAll(".mobile-donate-primary")
  ];

  donateButtons.forEach(btn => {
    if (!btn) return;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      openPixCheckout();
    });
  });
}

/**
 * Controle de Vídeo e Som (Autoplay mudo + Botão de Desmutar)
 */
function initVideoPlayer() {
  const video = document.getElementById("heroVideo");
  const soundPrompt = document.getElementById("btnSoundPrompt");

  if (!video) return;

  video.muted = true;
  video.play().catch(() => {});

  video.addEventListener("pause", () => {
    if (video.paused && !video.ended) {
      video.play().catch(() => {});
    }
  });

  if (soundPrompt) {
    soundPrompt.addEventListener("click", () => {
      video.muted = false;
      video.volume = 1.0;
      video.play().catch(() => {});
      soundPrompt.style.display = "none";
    });
  }
}

/**
 * Abas de Navegação (Sobre / Atualizações / Comentários)
 */
function initTabs() {
  const tabButtons = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".tab-content");

  tabButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const tabTarget = btn.getAttribute("data-tab");

      tabButtons.forEach(b => b.classList.remove("active"));
      tabContents.forEach(c => c.classList.remove("active"));

      btn.classList.add("active");
      const targetContent = document.getElementById(`tab-${tabTarget}`);
      if (targetContent) {
        targetContent.classList.add("active");
      }
    });
  });
}

/**
 * FAQ Accordion (Expandir / Recolher Dúvidas)
 */
function initFaqAccordion() {
  const faqItems = document.querySelectorAll(".faq-item");

  faqItems.forEach(item => {
    const questionBtn = item.querySelector(".faq-question");
    const icon = item.querySelector(".faq-icon");

    if (questionBtn) {
      questionBtn.addEventListener("click", () => {
        const isActive = item.classList.contains("active");

        faqItems.forEach(otherItem => {
          otherItem.classList.remove("active");
          const otherBtn = otherItem.querySelector(".faq-question");
          const otherIcon = otherItem.querySelector(".faq-icon");
          if (otherBtn) otherBtn.setAttribute("aria-expanded", "false");
          if (otherIcon) otherIcon.textContent = "+";
        });

        if (!isActive) {
          item.classList.add("active");
          questionBtn.setAttribute("aria-expanded", "true");
          if (icon) icon.textContent = "−";
        } else {
          item.classList.remove("active");
          questionBtn.setAttribute("aria-expanded", "false");
          if (icon) icon.textContent = "+";
        }
      });
    }
  });
}



/**
 * ====================================================================
 * POPUP DE SAÍDA (EXIT INTENT & BACK-REDIRECT) - FORÇADO & MULTI-GATILHO
 * ====================================================================
 */
function initExitPopup() {
  const exitModal = document.getElementById("exitModal");
  const btnClose = document.getElementById("btnCloseExitModal");
  const btnDismiss = document.getElementById("btnExitDismiss");
  const btnDonate = document.getElementById("btnExitDonate");

  if (!exitModal) return;

  let isPopupOpen = false;
  let cooldown = false;

  function openExitPopup() {
    const pixModal = document.getElementById("pixCheckoutModal");
    if (isPopupOpen || cooldown || (pixModal && pixModal.classList.contains("open"))) return;
    isPopupOpen = true;
    exitModal.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeExitPopup() {
    isPopupOpen = false;
    exitModal.classList.remove("open");
    document.body.style.overflow = "";

    // Cooldown de 4 segundos para não incomodar instantaneamente, mas rearmar se tentar sair de novo
    cooldown = true;
    setTimeout(() => {
      cooldown = false;
    }, 4000);
  }

  // 1. Gatilho Desktop: Movimento do cursor para fora do topo ou abas
  document.addEventListener("mouseleave", (e) => {
    if (e.clientY <= 80) {
      openExitPopup();
    }
  });

  document.addEventListener("mouseout", (e) => {
    if ((!e.relatedTarget && !e.toElement) || e.clientY <= 60) {
      openExitPopup();
    }
  });

  // 2. Perda de foco da janela (usuário clicou na barra de endereços, outra aba ou fora da janela)
  window.addEventListener("blur", () => {
    openExitPopup();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      openExitPopup();
    }
  });

  // 3. Gatilho Mobile & Desktop: Interceptação do botão Voltar (Back-Redirect Trap)
  function armHistoryTrap() {
    try {
      window.history.pushState({ trap: 1 }, "", window.location.href);
      window.history.pushState({ trap: 2 }, "", window.location.href);
    } catch (e) {}
  }

  armHistoryTrap();

  // Reativa o trap em qualquer clique ou toque na tela
  window.addEventListener("click", armHistoryTrap, { passive: true });
  window.addEventListener("touchstart", armHistoryTrap, { passive: true });

  window.addEventListener("popstate", () => {
    openExitPopup();
    armHistoryTrap();
  });

  // 4. Gatilho de Rolagem Rápida para o Topo (Gesto comum de saída no celular)
  let lastScrollY = window.scrollY;
  let reachedBottom = false;

  window.addEventListener("scroll", () => {
    const currentY = window.scrollY;
    if (currentY > 300) {
      reachedBottom = true;
    }
    if (reachedBottom && currentY < 80 && (lastScrollY - currentY > 120)) {
      openExitPopup();
    }
    lastScrollY = currentY;
  }, { passive: true });

  // 5. Botão de Doação do Popup de Saída -> Abre o checkout PIX SelectusPay
  if (btnDonate) {
    btnDonate.addEventListener("click", (e) => {
      e.preventDefault();
      closeExitPopup();
      openPixCheckout();
    });
  }

  if (btnClose) btnClose.addEventListener("click", closeExitPopup);
  if (btnDismiss) btnDismiss.addEventListener("click", closeExitPopup);

  exitModal.addEventListener("click", (e) => {
    if (e.target === exitModal) {
      closeExitPopup();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && exitModal.classList.contains("open")) {
      closeExitPopup();
    }
  });

  // Disponibiliza funções globais para teste imediato
  window.openExitPopup = openExitPopup;
  window.closeExitPopup = closeExitPopup;
}

/**
 * Botões de Compartilhar (Web Share API ou Copiar Link)
 */
function initShareButtons() {
  const shareButtons = [
    document.getElementById("btnShareHeader"),
    document.getElementById("btnShareSidebar"),
    document.getElementById("btnMobileShare")
  ];

  shareButtons.forEach(btn => {
    if (!btn) return;
    btn.addEventListener("click", async () => {
      if (navigator.share) {
        try {
          await navigator.share({
            title: CONFIG.shareTitle,
            text: CONFIG.shareText,
            url: CONFIG.shareUrl
          });
        } catch (err) {}
      } else {
        try {
          await navigator.clipboard.writeText(CONFIG.shareUrl);
          showToast("Link da campanha copiado!");
        } catch (err) {
          copyFallback(CONFIG.shareUrl);
          showToast("Link da campanha copiado!");
        }
      }
    });
  });
}

/**
 * Menu Hamburguer Mobile
 */
function initMobileMenu() {
  const btnToggle = document.getElementById("btnToggleMenu");
  const nav = document.getElementById("mainNav");
  const navLinks = document.querySelectorAll(".nav-link");

  if (!btnToggle || !nav) return;

  btnToggle.addEventListener("click", () => {
    nav.classList.toggle("open");
  });

  navLinks.forEach(link => {
    link.addEventListener("click", () => {
      nav.classList.remove("open");
    });
  });
}

/**
 * Notificação Toast Flutuante
 */
function showToast(message) {
  const toast = document.getElementById("toastNotification");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

/**
 * Fallback para cópia em navegadores sem navigator.clipboard
 */
function copyFallback(text) {
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.style.position = "fixed";
  textArea.style.opacity = "0";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try {
    document.execCommand("copy");
  } catch (err) {}
  document.body.removeChild(textArea);
}
