export type OrgConfig = {
  logo: string;
  active: boolean;
  projects: boolean;
  satisfaction: boolean;
  resolution: boolean;
  tickets: boolean;
};


export const organizationConfig: Record<string, OrgConfig> = {

  "CB": {
    logo: "images/logos/org-logo-cb.svg",
    active: true,
    projects: true,
    satisfaction: true, 
    resolution: false,
    tickets: true,
  },

  // setting awe to false will hide from the org panel
  "AWE": {
    logo: "images/logos/org-logo-awe.svg",
    active: true,
    projects: true,
    satisfaction: true,
    resolution: true,
    tickets: true,
  },

  "AWSOM": {
    logo: "images/logos/org-logo-as.svg",
    active: true,
    projects: true,
    satisfaction: true,
    resolution: false,
    tickets: true,
  },

  "ABF": {
    logo: "images/logos/org-logo-ab.svg",
    active: true,
    projects: true,
    satisfaction: true,
    resolution: false,
    tickets: true,
  },

  "MO": {
    logo: "images/logos/org-logo-mo.svg",
    active: true,
    projects: true,
    satisfaction: true,
    resolution: false,
    tickets: true,
  },


  "ALWF": {
    logo: "images/logos/org-logo-alwf.svg",
    active: true,
    projects: true,
    satisfaction: true,
    resolution: false,
    tickets: true,
  },


  "HWHI": {
    logo: "images/logos/org-logo-wh.svg",
    active: true,
    projects: true,
    satisfaction: true,
    resolution: false,
    tickets: true,
  },
};
