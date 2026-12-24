
export interface DesignSpec {
  title: string;
  designType: string;

  dimensions: {
    width: number;
    height: number;
    unit: 'px';
  };

  purpose: string;
  targetAudience: string;

  style: {
    theme: string;
    mood: string;
    visualStyle: string;

    colorPalette: string[];

    typography: {
      heading: string;
      body: string;
      hierarchy: {
        headline: string;
        subheadline: string;
        body: string;
        callToAction: string;
      };
    };
  };

  background: {
    type: 'solid' | 'gradient' | 'image' | 'pattern' | 'custom';
    color: string;
    description: string;
  };

  layout: {
    description: string;
    alignment: string;
    structure: string[];
    visualHierarchy: string[];
    composition: string;
  };

  elements: {
    type: string;
    content: string;
    position: string;
    size: string;
    description: string;
  }[];

  content: {
    headline: string;
    subheadline: string;
    body: string[];
    callToAction: string;
  };

  visualDirection: string;
}
