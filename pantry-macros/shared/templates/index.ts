/** Every recipe template, each one a dish with its own title and method. */
import type { Template } from "./kit";
import { RICE_BOWLS, SALADS, SKEWERS, TRAYBAKES, WRAPS_ } from "./bowls";
import { BREAKFAST_TEMPLATES } from "./breakfast";
import { CURRY_TEMPLATES } from "./curries";
import { EVERYDAY_TEMPLATES } from "./everyday";
import { MEXICAN_TEMPLATES } from "./mexican";
import { MORE_TEMPLATES } from "./more";
import { NOODLE_TEMPLATES } from "./noodles";
import { PASTA_TEMPLATES } from "./pasta";
import { QUICK_TEMPLATES } from "./quick";
import { RICE_TEMPLATES } from "./rice";
import { SET_FORGET_TEMPLATES } from "./setforget";

export const TEMPLATES: Template[] = [...RICE_BOWLS, ...TRAYBAKES, ...WRAPS_, ...SALADS, ...SKEWERS, ...CURRY_TEMPLATES, ...PASTA_TEMPLATES, ...NOODLE_TEMPLATES, ...RICE_TEMPLATES, ...MEXICAN_TEMPLATES, ...BREAKFAST_TEMPLATES, ...EVERYDAY_TEMPLATES, ...MORE_TEMPLATES, ...QUICK_TEMPLATES, ...SET_FORGET_TEMPLATES];
