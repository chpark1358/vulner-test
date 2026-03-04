export function decorateCodeBlocks(root: HTMLElement | null) {
  if (!root) return;
  const blocks = Array.from(root.querySelectorAll<HTMLElement>("pre"));
  blocks.forEach((block) => {
    if (block.dataset.enhanced === "true") return;
    block.dataset.enhanced = "true";

    const wrapper = document.createElement("div");
    wrapper.className = "code-block";

    const actions = document.createElement("div");
    actions.className = "code-block__actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.textContent = "복사";

    copyBtn.addEventListener("click", async () => {
      const original = copyBtn.textContent;
      try {
        const text = block.innerText;
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const textarea = document.createElement("textarea");
          textarea.value = text;
          textarea.setAttribute("readonly", "");
          textarea.style.position = "fixed";
          textarea.style.top = "-999px";
          textarea.style.opacity = "0";
          document.body.appendChild(textarea);
          textarea.focus();
          textarea.select();
          document.execCommand("copy");
          document.body.removeChild(textarea);
        }
        copyBtn.textContent = "복사됨";
        copyBtn.disabled = true;
        setTimeout(() => {
          copyBtn.textContent = original;
          copyBtn.disabled = false;
        }, 1600);
      } catch (error) {
        console.error("복사 실패", error);
        copyBtn.textContent = "실패";
        setTimeout(() => {
          copyBtn.textContent = original;
        }, 1200);
      }
    });

    actions.appendChild(copyBtn);

    block.parentNode?.insertBefore(wrapper, block);
    wrapper.appendChild(actions);
    wrapper.appendChild(block);
  });
}
