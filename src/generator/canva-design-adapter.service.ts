
import { Injectable } from '@nestjs/common';
import { DesignSpec } from '../gemini/interfaces/design-spec.interface.js';

@Injectable()
export class CanvaDesignAdapterService {
  toCanvaBrief(spec: DesignSpec): string {
    const elements = spec.elements
      .map(
        (element, index) =>
          `
${index + 1}. ${element.type}
   Content: ${element.content}
   Position: ${element.position}
   Relative size: ${element.size}
   Description: ${element.description}
`,
      )
      .join('\n');

    const body = spec.content.body
      .map((item) => `- ${item}`)
      .join('\n');

    const structure = spec.layout.structure
      .map((item) => `- ${item}`)
      .join('\n');

    const visualHierarchy = spec.layout.visualHierarchy
      .map((item, index) => `${index + 1}. ${item}`)
      .join('\n');

    const typographyHierarchy = `
- Headline: ${spec.style.typography.hierarchy.headline}
- Subheadline: ${spec.style.typography.hierarchy.subheadline}
- Body: ${spec.style.typography.hierarchy.body}
- Call to Action: ${spec.style.typography.hierarchy.callToAction}
`;

    return `
Create a professional, polished, fully editable Canva design based on the following specification.

IMPORTANT:
The specification below is the primary source of truth.
Follow the requested content, visual style, colors, layout, and canvas dimensions.
Do not invent unrelated content or change the design concept.

==================================================
DESIGN INFORMATION
==================================================

TITLE:
${spec.title}

DESIGN TYPE:
${spec.designType}

PURPOSE:
${spec.purpose}

TARGET AUDIENCE:
${spec.targetAudience}

==================================================
CANVAS SPECIFICATIONS
==================================================

Width: ${spec.dimensions.width}px
Height: ${spec.dimensions.height}px
Unit: ${spec.dimensions.unit}
Aspect ratio: ${spec.dimensions.width / spec.dimensions.height}
Orientation: ${
      spec.dimensions.width > spec.dimensions.height
        ? 'Landscape'
        : spec.dimensions.width < spec.dimensions.height
          ? 'Portrait'
          : 'Square'
    }

CANVAS REQUIREMENTS:
- Use exactly the specified canvas dimensions.
- Preserve the specified aspect ratio and orientation.
- Do not rotate or reinterpret the canvas dimensions.
- Keep all important elements within the canvas boundaries.
- Maintain appropriate spacing and margins.

==================================================
VISUAL STYLE
==================================================

Theme:
${spec.style.theme}

Mood:
${spec.style.mood}

Visual Style:
${spec.style.visualStyle}

Color Palette:
${spec.style.colorPalette.join(', ')}

COLOR REQUIREMENTS:
- Use the provided palette consistently.
- Maintain sufficient contrast between text and background.
- Use colors according to their visual importance.
- Avoid introducing unrelated colors.

==================================================
BACKGROUND
==================================================

Background Type:
${spec.background.type}

Background Color:
${spec.background.color}

Background Description:
${spec.background.description}

BACKGROUND REQUIREMENTS:
- Follow the specified background concept.
- Ensure the background supports text readability.
- Avoid excessive decoration.
- Keep foreground elements visually distinguishable.

==================================================
TYPOGRAPHY
==================================================

Heading Font:
${spec.style.typography.heading}

Body Font:
${spec.style.typography.body}

Typography Hierarchy:
${typographyHierarchy}

TYPOGRAPHY REQUIREMENTS:
- Establish clear differences in text prominence.
- Make the headline the primary text focal point.
- Keep body text readable.
- Ensure CTA text is noticeable.
- Preserve the exact wording of the specified content.

==================================================
LAYOUT AND COMPOSITION
==================================================

Layout Description:
${spec.layout.description}

Alignment:
${spec.layout.alignment}

Composition:
${spec.layout.composition}

Layout Structure:
${structure}

Visual Hierarchy:
${visualHierarchy}

LAYOUT REQUIREMENTS:
- Follow the specified composition.
- Respect the visual hierarchy.
- Maintain balanced spacing and alignment.
- Avoid overlapping elements.
- Ensure the design works naturally with the specified canvas dimensions.

==================================================
VISUAL ELEMENTS
==================================================

${elements}

ELEMENT REQUIREMENTS:
- Use appropriate editable Canva elements.
- Follow each element's specified position and relative size.
- Maintain consistency between visual elements.
- Do not let decorative elements compete with the headline.
- Preserve the intended visual relationships.

==================================================
DESIGN CONTENT
==================================================

Headline:
${spec.content.headline}

Subheadline:
${spec.content.subheadline}

Body:
${body}

Call to Action:
${spec.content.callToAction}

CONTENT REQUIREMENTS:
- Preserve the provided text.
- Do not omit important information.
- Do not add unrelated text.
- Maintain readability and appropriate text spacing.

==================================================
OVERALL VISUAL DIRECTION
==================================================

${spec.visualDirection}

==================================================
FINAL DESIGN REQUIREMENTS
==================================================

1. Create a professional and visually coherent design.
2. Follow all specified dimensions and design instructions.
3. Preserve the requested visual hierarchy.
4. Use editable text, shapes, images, and other Canva elements.
5. Maintain visual balance and readability.
6. Avoid unnecessary decorative elements.
7. Ensure the final result looks intentional and professionally art-directed.

The final result must be an editable Canva design, not merely a flattened image.
`;
  }
}
