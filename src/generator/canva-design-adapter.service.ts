
import { Injectable } from '@nestjs/common';
import { DesignSpec } from '../gemini/interfaces/design-spec.interface.js';

@Injectable()
export class CanvaDesignAdapterService {
  toCanvaBrief(spec: DesignSpec): string {
    const elements = spec.elements
      .map(
        (element) =>
          `- ${element.type}: ${element.content}. ` +
          `Position: ${element.position}. ` +
          `${element.description}`,
      )
      .join('\n');

    const body = spec.content.body
      .map((item) => `- ${item}`)
      .join('\n');

    return `
Create an editable Canva design based on the following specification.

TITLE:
${spec.title}

DESIGN TYPE:
${spec.designType}

DIMENSIONS:
- Canvas width: ${spec.dimensions.width}px
- Canvas height: ${spec.dimensions.height}px
- Aspect ratio: ${spec.dimensions.width / spec.dimensions.height}
- Orientation: ${
  spec.dimensions.width > spec.dimensions.height
    ? 'Landscape'
    : spec.dimensions.width < spec.dimensions.height
      ? 'Portrait'
      : 'Square'
}

MANDATORY CANVAS REQUIREMENTS:
- Use exactly the specified canvas width and height.
- Preserve the specified aspect ratio and orientation.
- Do not change, reinterpret, or automatically rotate the canvas dimensions.
- Ensure the final Canva design uses the requested format.

PURPOSE:
${spec.purpose}

TARGET AUDIENCE:
${spec.targetAudience}

VISUAL STYLE:
Theme: ${spec.style.theme}
Mood: ${spec.style.mood}

COLOR PALETTE:
${spec.style.colorPalette.join(', ')}

TYPOGRAPHY:
Heading: ${spec.style.typography.heading}
Body: ${spec.style.typography.body}

LAYOUT:
${spec.layout.description}

Alignment: ${spec.layout.alignment}

Structure:
${spec.layout.structure.map((item) => `- ${item}`).join('\n')}

VISUAL ELEMENTS:
${elements}

CONTENT:
Headline: ${spec.content.headline}
Subheadline: ${spec.content.subheadline}

Body:
${body}

Call to Action:
${spec.content.callToAction}

VISUAL DIRECTION:
${spec.visualDirection}

Create a polished, visually consistent, editable Canva layout.
Preserve the specified text, colors, hierarchy, and design direction.
`;
  }
}
