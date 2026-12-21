export type PaseoApi = TabNamerHostApi;
export type Workspace = Exclude<
  Parameters<PaseoApi["workspaces"]["ref"]>[0],
  string
>;
export type Agent = Exclude<Parameters<PaseoApi["agents"]["ref"]>[0], string>;
