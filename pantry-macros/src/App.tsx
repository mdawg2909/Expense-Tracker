import { go } from "./nav";
import type { FunctionComponent } from "preact";
import { useStore, useTab, type Tab } from "./store";
import { Icon, UndoBar } from "./ui";
import { RecipesScreen } from "./screens/Recipes";
import { PantryScreen } from "./screens/Pantry";
import { ScanScreen } from "./screens/Scan";
import { MineSheet } from "./screens/MineSheet";
import { TodayScreen } from "./screens/Today";
import { ShopScreen } from "./screens/Lists";

const TABS: { id: Tab; label: string; icon: FunctionComponent; screen: FunctionComponent }[] = [
  { id: "today", label: "Today", icon: Icon.today, screen: TodayScreen },
  { id: "recipes", label: "Recipes", icon: Icon.recipes, screen: RecipesScreen },
  { id: "scan", label: "Scan", icon: Icon.scan, screen: ScanScreen },
  { id: "pantry", label: "Pantry", icon: Icon.pantry, screen: PantryScreen },
  { id: "shop", label: "Shopping", icon: Icon.shop, screen: ShopScreen },
];

export function App() {
  const [tab] = useTab();
  const s = useStore();
  const Screen = TABS.find((t) => t.id === tab)!.screen;
  const badge: Partial<Record<Tab, number>> = {
    pantry: s.inventory.filter((i) => i.uncertain).length,
    scan: s.photos.filter((p) => p.status === "failed" || p.status === "blurry").length + s.check.length,
    shop: s.shopping.filter((i) => !i.done).length,
  };
  return (
    <div class="shell">
      <main class="shell__main" id="main">
        <Screen />
      </main>
      <MineSheet />
      <UndoBar />
      <nav class="tabbar" aria-label="Sections">
        {TABS.map((t) => (
          <a key={t.id} class="tabbar__item" href={`#${t.id}`} onClick={go(t.id)} aria-current={tab === t.id ? "page" : undefined}>
            <t.icon />
            <span class="tabbar__label">{t.label}</span>
            {!!badge[t.id] && (
              <span class="tabbar__badge num">
                {badge[t.id]}
                <span class="visually-hidden"> waiting</span>
              </span>
            )}
          </a>
        ))}
      </nav>
    </div>
  );
}
