/**
 * A light tap where the phone can give one, and nothing where it cannot; it
 * is never the only signal. Android Chrome has navigator.vibrate. Safari on
 * iOS 17.4+ has no API, but ticks when a switch control is toggled, so we
 * toggle a hidden one. Silent on desktop and older iPhones.
 */
export function haptic() {
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(10);
      return;
    }
    const label = document.createElement("label");
    label.ariaHidden = "true";
    label.style.cssText = "position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);opacity:0;pointer-events:none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    label.append(input);
    document.body.append(label);
    label.click();
    label.remove();
  } catch {
    /* no haptics here */
  }
}
