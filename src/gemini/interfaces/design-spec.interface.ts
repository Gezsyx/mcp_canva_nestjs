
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
    colorPalette: string[];
    typography: {
      heading: string;
      body: string;
    };
  };

  layout: {
    description: string;
    alignment: string;
    structure: string[];
  };

  elements: {
    type: string;
    content: string;
    position: string;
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
