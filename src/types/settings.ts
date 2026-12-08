// Setting definitions and schemas for the settings UI

export interface SettingDefinition {
  key: string;
  title: string;
  description: string;
  dependsOn?: string;
  webExtensionOnly?: boolean;
}

export interface SettingGroup {
  id: string;
  title: string;
  icon: string;
  note?: string;
  settings: SettingDefinition[];
}

export interface SettingRowOptions {
  key: string;
  title: string;
  description: string;
  isChecked: boolean;
  isDisabled?: boolean;
  onChange?: ((key: string, value: boolean) => void) | null;
}

export interface SettingGroupCardOptions {
  title: string;
  icon: string;
  contentNodes: Node[];
  note?: string | null;
}

export interface RenderSettingsGroupsOptions {
  container: HTMLElement;
  groups: SettingGroup[];
  getSettingVal: (key: string) => boolean;
  setSettingVal: (key: string, value: boolean) => void;
  isWebExtension?: boolean;
  onSettingChange?: ((key: string, value: boolean) => void) | null;
  isSettingDisabled?: ((setting: SettingDefinition) => boolean) | null;
}
