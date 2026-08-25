/**
 * ====================================================================
 * CONFIGURAÇÃO DA CAMPANHA / PÁGINA DE VENDAS
 * ====================================================================
 */
const CONFIG = {
  // Link de checkout oficial para redirecionamento direto
  checkoutUrl: "https://pagamento.vakinhahoje.icu/Cil9qRAs",

  // Chave Pix da campanha (para cópia rápida no card lateral)
  pixKey: "doe@ajudekaue.org",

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
  initPixCopy();
  initDonateButtons();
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
  const pixKeyText = document.getElementById("pixKeyText");

  if (pixKeyText) {
    pixKeyText.textContent = CONFIG.pixKey;
  }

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
 * Constrói a URL de checkout preservando e repassando TODAS as UTMs e parâmetros da URL atual
 */
function getCheckoutUrlWithUtms() {
  const baseUrl = CONFIG.checkoutUrl;

  try {
    const targetUrl = new URL(baseUrl, window.location.href);
    const currentParams = new URLSearchParams(window.location.search);

    // Adiciona / atualiza todos os parâmetros de rastreamento (UTMs, src, sck, fbclid, gclid, etc.)
    currentParams.forEach((val, key) => {
      targetUrl.searchParams.set(key, val);
    });

    return targetUrl.toString();
  } catch (err) {
    const currentQuery = window.location.search;
    if (!currentQuery) return baseUrl;
    const separator = baseUrl.includes("?") ? "&" : "?";
    return baseUrl + separator + currentQuery.replace(/^\?/, "");
  }
}

/**
 * Redireciona o usuário para o checkout levando todas as UTMs
 */
function redirectToCheckout() {
  const finalUrl = getCheckoutUrlWithUtms();
  window.location.href = finalUrl;
}

/**
 * Inicializa todos os botões de doação da página para redirecionar diretamente ao checkout com UTMs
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
      redirectToCheckout();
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
 * Copiar Chave Pix Estática do Card Lateral
 */
function initPixCopy() {
  const btnCopyPix = document.getElementById("btnCopyPix");

  if (!btnCopyPix) return;

  btnCopyPix.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(CONFIG.pixKey);
      btnCopyPix.textContent = "Copiado!";
      btnCopyPix.classList.add("copied");
      showToast("Chave Pix copiada com sucesso!");

      setTimeout(() => {
        btnCopyPix.textContent = "Copiar";
        btnCopyPix.classList.remove("copied");
      }, 2200);
    } catch (err) {
      copyFallback(CONFIG.pixKey);
      btnCopyPix.textContent = "Copiado!";
      setTimeout(() => {
        btnCopyPix.textContent = "Copiar";
      }, 2200);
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
    if (isPopupOpen || cooldown) return;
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

  // 5. Botão de Doação do Popup de Saída -> Redireciona diretamente para o checkout com UTMs
  if (btnDonate) {
    btnDonate.addEventListener("click", (e) => {
      e.preventDefault();
      closeExitPopup();
      redirectToCheckout();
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
