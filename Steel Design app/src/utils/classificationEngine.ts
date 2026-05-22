import type { SteelSection } from '@/data/steelSections';
import { getEpsilon } from './materialUtils';

export type SectionClass = 1 | 2 | 3 | 4;

export interface ClassificationResult {
  overallClass: SectionClass;
  flangeClass: SectionClass;
  webClass: SectionClass;
  epsilon: number;
  flange: {
    c: number;
    ratio: number;
    limits: [number, number, number];
    equation: string;
  };
  web: {
    c: number;
    ratio: number;
    limits: [number, number, number];
    equation: string;
    mode: 'bending' | 'compression' | 'combined';
  };
}

export class ClassificationEngine {
  static classify(section: SteelSection, fy: number, mode: 'bending' | 'compression' = 'bending'): ClassificationResult {
    const epsilon = getEpsilon(fy);
    
    // 1. Flange Classification (Outstand)
    const c_f = (section.b - section.tw - 2 * section.r) / 2;
    const ratio_f = c_f / section.tf;
    const limits_f: [number, number, number] = [9 * epsilon, 10 * epsilon, 14 * epsilon];
    
    let flangeClass: SectionClass = 4;
    if (ratio_f <= limits_f[0]) flangeClass = 1;
    else if (ratio_f <= limits_f[1]) flangeClass = 2;
    else if (ratio_f <= limits_f[2]) flangeClass = 3;

    // 2. Web Classification
    const c_w = section.h - 2 * section.tf - 2 * section.r;
    const ratio_w = c_w / section.tw;
    
    let limits_w: [number, number, number];
    let webEquation: string;
    
    if (mode === 'bending') {
      limits_w = [72 * epsilon, 83 * epsilon, 124 * epsilon];
      webEquation = `c/t_w = ${ratio_w.toFixed(2)} \\le 72\\varepsilon, 83\\varepsilon, 124\\varepsilon`;
    } else {
      limits_w = [33 * epsilon, 38 * epsilon, 42 * epsilon];
      webEquation = `c/t_w = ${ratio_w.toFixed(2)} \\le 33\\varepsilon, 38\\varepsilon, 42\\varepsilon`;
    }

    let webClass: SectionClass = 4;
    if (ratio_w <= limits_w[0]) webClass = 1;
    else if (ratio_w <= limits_w[1]) webClass = 2;
    else if (ratio_w <= limits_w[2]) webClass = 3;

    const overallClass = Math.max(flangeClass, webClass) as SectionClass;

    return {
      overallClass,
      flangeClass,
      webClass,
      epsilon,
      flange: {
        c: c_f,
        ratio: ratio_f,
        limits: limits_f,
        equation: `c/t_f = ${ratio_f.toFixed(2)} \\le 9\\varepsilon, 10\\varepsilon, 14\\varepsilon`
      },
      web: {
        c: c_w,
        ratio: ratio_w,
        limits: limits_w,
        equation: webEquation,
        mode
      }
    };
  }
}
