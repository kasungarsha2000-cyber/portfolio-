import { 
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, 
  WidthType, AlignmentType, HeadingLevel, PageNumber, 
  VerticalAlign, BorderStyle, ShadingType, Header, Footer,
  ImageRun
} from 'docx';
import { saveAs } from 'file-saver';
import type { SteelState } from '@/store/steelStore';
import type { CalcStepData } from '@/components/calculator/CalculationSheet';

export class ExportService {
  /**
   * Generates a professional Word document for the structural calculations
   */
  static async generateWordDoc(project: SteelState, allCalculations: { title: string; steps: CalcStepData[] }[]): Promise<void> {
    const doc = new Document({
      sections: [
        // 1. Cover Page
        this.createCoverPage(project),
        
        // 2. Main Content
        {
          properties: {},
          headers: {
            default: new Header({
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: `Project: ${project.activeProject.name} | Ref: ${project.activeProject.id}`, size: 18, color: "999999" }),
                  ],
                  alignment: AlignmentType.RIGHT,
                }),
              ],
            }),
          },
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: "Page ", size: 18 }),
                    new TextRun({ children: [PageNumber.CURRENT], size: 18 }),
                    new TextRun({ text: " of ", size: 18 }),
                    new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18 }),
                  ],
                  alignment: AlignmentType.CENTER,
                }),
              ],
            }),
          },
          children: [
            // Table of Contents Placeholder
            new Paragraph({
              text: "Table of Contents",
              heading: HeadingLevel.HEADING_1,
              pageBreakBefore: true,
            }),
            new Paragraph({ text: "[Auto-generated Table of Contents]", spacing: { after: 400 } }),

            // Section 1: Project Summary
            this.createHeading("1. Project Summary"),
            this.createSummaryTable(project),

            // Per-Member Calculations
            ...allCalculations.flatMap((calc, idx) => 
              this.createCalculationSection(calc.title, calc.steps, idx + 2)
            ),
          ],
        },
      ],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `${project.activeProject.name}_Calculations.docx`);
  }

  private static createCoverPage(project: SteelState): any {
    return {
      properties: {
        page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } }
      },
      children: [
        new Paragraph({ spacing: { before: 2000 } }),
        new Paragraph({
          children: [
            new TextRun({
              text: "STRUCTURAL DESIGN CALCULATIONS",
              bold: true,
              size: 48,
              color: "2A6496",
            }),
          ],
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: "EUROCODE 3 COMPLIANCE REPORT",
              size: 24,
              color: "666666",
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { after: 1000 },
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: project.activeProject.name,
              bold: true,
              size: 36,
            }),
          ],
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({
          children: [
            new TextRun({ text: `ID: ${project.activeProject.id}`, size: 18 }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { after: 2000 },
        }),
        new Paragraph({
          children: [
            new TextRun({
              text: "Standard: EN 1993-1-1:2005",
              bold: true,
              size: 20,
            }),
          ],
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({
          children: [
            new TextRun({ text: `Generated: ${new Date().toLocaleDateString()}`, size: 18 }),
          ],
          alignment: AlignmentType.CENTER,
        }),
      ],
    };
  }

  private static createHeading(text: string): Paragraph {
    return new Paragraph({
      text: text,
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    });
  }

  private static createSummaryTable(project: SteelState): Table {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph("Steel Grade")], shading: { fill: "F3F4F6", type: ShadingType.CLEAR } }),
            new TableCell({ children: [new Paragraph(project.steelGrade)] }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph("Partial Safety Factors")], shading: { fill: "F3F4F6", type: ShadingType.CLEAR } }),
            new TableCell({ children: [new Paragraph(`gamma_M0: ${project.gammaM0}, gamma_M1: ${project.gammaM1}, gamma_M2: ${project.gammaM2}`)] }),
          ],
        }),
      ],
    });
  }

  private static createCalculationSection(title: string, steps: CalcStepData[], sectionNum: number): any[] {
    const children: any[] = [
      new Paragraph({
        text: `${sectionNum}. ${title}`,
        heading: HeadingLevel.HEADING_1,
        pageBreakBefore: true,
        spacing: { before: 400, after: 200 },
      }),
    ];

    steps.forEach(step => {
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `Step ${step.stepNumber}: ${step.title}`, bold: true, size: 24 }),
            new TextRun({ text: ` [${step.clause}]`, italics: true, size: 18, color: "666666" }),
          ],
          spacing: { before: 200, after: 100 },
        })
      );

      step.equations.forEach(eq => {
        children.push(new Paragraph({ text: `Formula: ${eq.latex}`, indent: { left: 400 } }));
        children.push(
          new Table({
            width: { size: 90, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({ 
                    children: [new Paragraph(`Substitution: ${eq.substituted}`)],
                    shading: { fill: "F9FAFB", type: ShadingType.CLEAR },
                    borders: { top: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL } }
                  }),
                  new TableCell({ 
                    children: [new Paragraph({ children: [new TextRun({ text: `${eq.result} ${eq.unit || ""}`, bold: true })], alignment: AlignmentType.RIGHT })],
                    borders: { top: { style: BorderStyle.NIL }, left: { style: BorderStyle.NIL }, bottom: { style: BorderStyle.NIL }, right: { style: BorderStyle.NIL } }
                  }),
                ],
              }),
            ],
            indent: { size: 400, type: WidthType.DXA },
          })
        );
      });
    });

    return children;
  }
}
