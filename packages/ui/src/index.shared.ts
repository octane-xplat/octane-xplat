// @octane-xplat/ui — the portable component library: one element vocabulary
// for web, iOS/Android, macOS, and Linux. Import everything below from the
// package root:
//
//   import { Stack, TextInput } from '@octane-xplat/ui'
//
// Canonical subpaths:
//   @octane-xplat/ui/routing       — route definitions, navigation operations,
//                                    back handling, and router state.
//   @octane-xplat/ui/data          — stores, collection data, and query cache.
//   @octane-xplat/ui/markdown      — Markdown components, parsing, streaming,
//                                    outlines, and syntax tokenization.
//   @octane-xplat/ui/chat          — Chat components, composer, and useChat* hooks.
//   @octane-xplat/ui/ios           — iOS-authentic widgets (UISwitch, UITableView…).
//   @octane-xplat/ui/android       — Android-authentic widgets (MaterialSwitch…).
//   @octane-xplat/ui/nativescript  — shared iOS/Android plumbing.
//   @octane-xplat/ui/web           — DOM-only contracts (web/linux builds).
//   @octane-xplat/ui/macos         — AppKit-specific contracts.

// Foundations and common controls
export { SmoothCorners } from './components/layout/smooth-corners/SmoothCorners.tsrx'
export type {
  CornerConfig,
  CornerCurve,
  CornerOptions,
  PerCornerConfig,
  SmoothAndroidConfig,
  SmoothBorderConfig,
  SmoothCornersProps,
  SmoothShadowConfig,
} from './components/layout/smooth-corners/props'
export { View } from './components/layout/View.tsrx'
/** Vertical flow stack (Astryx `Stack` with direction="vertical"). */
export { VStack } from './components/layout/VStack.tsrx'
/** Horizontal flow stack (Astryx `Stack` with direction="horizontal"). */
export { HStack } from './components/layout/HStack.tsrx'
export { Grid, GridSpan } from './components/layout/Grid.tsrx'
/** Flow container — `direction`, `hAlign`/`vAlign`, spacing-step
 *  `gap`/`padding`. Overlapping children belong in `Absolute`. */
export { Stack } from './components/layout/Stack.tsrx'
/** Per-child size/alignment override inside `Stack`. */
export { StackItem } from './components/layout/StackItem.tsrx'
export { Center } from './components/layout/Center.tsrx'
export { Section } from './components/collections/Section.tsrx'
/** Five-slot page region primitive (Astryx `Layout` + its header/content
 *  regions). AppShell owns the app frame; Layout structures inside it. */
export {
  Layout,
  LayoutHeader,
  LayoutContent,
  LayoutFooter,
  LayoutPanel,
} from './components/layout/Layout.tsrx'

export { AspectRatio } from './components/layout/AspectRatio.tsrx'
export { VisuallyHidden } from './components/content/VisuallyHidden.tsrx'
/** Keyboard focus containment — React Aria's FocusScope. Check
 *  `getFocusScopeCapabilities()` before relying on the behavior flags. */
export { FocusScope, getFocusScopeCapabilities } from './components/overlays/FocusScope.tsrx'
export { Absolute } from './components/layout/Absolute.tsrx'
export type { SetTranslate } from './props'
export { usePanGesture$, usePinchGesture$, useInteractionScope$ } from './gestures/hooks.tsrx'
export { compete, simultaneous, prioritize } from './gestures/composition'
export type * from './gestures/types'
export type {
  ClassValue,
  StyleProp,
  Renderable,
  HostElement,
  PlatformProps,
  ElementType,
  ElementComponent,
  HostedComponent,
  HostedComponentProps,
  ScreenComponent,
  LayoutComponent,
  TypeaheadKeyEvent,
  CustomOperatorEditorProps,
} from './props'

export { setTranslate } from './internal/layout/translate'
export { Spacer } from './components/layout/Spacer.tsrx'
export { Text } from './components/content/Text.tsrx'
export { RichText, RichTextSpan } from './components/content/RichText.tsrx'
export { Pressable } from './components/actions/Pressable.tsrx'
export { Button } from './components/actions/Button.tsrx'
export { IconButton } from './components/media/IconButton.tsrx'
export { ButtonGroup } from './components/actions/ButtonGroup.tsrx'
export { ToggleButton, ToggleButtonGroup } from './components/actions/ToggleButton.tsrx'
export { ClickableCard } from './components/actions/ClickableCard.tsrx'
export { SelectableCard } from './components/actions/SelectableCard.tsrx'
export { MoreMenu } from './components/overlays/MoreMenu.tsrx'
export {
  PowerSearch,
  PowerSearchToken,
  PowerSearchFilterEditor,
} from './components/forms/PowerSearch.tsrx'

export {
  createPowerSearchConfig,
  usePowerSearchConfig,
  resolveOperatorLabel,
} from './components/forms/power-search-config'

export { Collapsible, CollapsibleGroup } from './components/collections/Collapsible.tsrx'
export { Accordion } from './components/collections/Accordion.tsrx'
/** Self-drawn checkbox, exported under Astryx's component name. */
export { Checkbox as CheckboxInput } from './components/forms/Checkbox.tsrx'
/** Single-choice option list, exported under Astryx's component name. */
export { RadioGroup as RadioList } from './components/forms/RadioGroup.tsrx'
export { DropdownMenu } from './components/overlays/DropdownMenu.tsrx'
export { ContextMenu } from './components/overlays/ContextMenu.tsrx'
export { Badge } from './components/feedback/Badge.tsrx'
/** Visual separator between content sections, exported under Astryx's name. */
export { Separator as Divider } from './components/feedback/Separator.tsrx'
export { Skeleton } from './components/feedback/Skeleton.tsrx'
export { Avatar, AvatarStatusDot } from './components/media/Avatar.tsrx'
export { AvatarGroup, AvatarGroupOverflow } from './components/media/AvatarGroup.tsrx'
export type {
  AccordionItemSpec,
  AccordionProps,
  AvatarGroupProps,
  AvatarProps,
  BadgeProps,
  ButtonProps,
  IconButtonProps,
  ButtonGroupProps,
  ButtonGroupContextValue,
  ButtonGroupOrientation,
  ToggleButtonProps,
  ToggleButtonGroupProps,
  ToggleButtonGroupSingleProps,
  ToggleButtonGroupMultipleProps,
  ClickableCardProps,
  SelectableCardProps,
  MoreMenuProps,
  MoreMenuPlacement,
  MoreMenuAlignment,
  MoreMenuPresentation,
  PowerSearchProps,
  PowerSearchSize,
  PowerSearchTokenProps,
  PowerSearchEditorProps,
  PowerSearchFilterEditorProps,
  PowerSearchComponentOverride,
  PowerSearchComponents,
  PowerSearchHandle,
  PowerSearchChangeType,
  PowerSearchConfig,
  PowerSearchField,
  PowerSearchOperator,
  PowerSearchOperatorBase,
  PowerSearchOperatorWithLabel,
  PowerSearchOperatorWithI18nKey,
  OperatorValue,
  EmptyOperatorValue,
  StringOperatorValue,
  StringListOperatorValue,
  IntegerOperatorValue,
  FloatOperatorValue,
  TimeOperatorValue,
  DateAbsoluteOperatorValue,
  DateRelativeOperatorValue,
  DateRangeOperatorValue,
  EnumOperatorValue,
  EnumListOperatorValue,
  EntityListOperatorValue,
  CustomOperatorValue,
  NestedOperatorValue,
  FilterValue,
  FilterValueEmpty,
  FilterValueString,
  FilterValueStringList,
  FilterValueInteger,
  FilterValueFloat,
  FilterValueTime,
  FilterValueDateAbsolute,
  FilterValueDateRelative,
  FilterValueDateRange,
  FilterValueEnum,
  FilterValueEnumList,
  FilterValueEntityList,
  FilterValueCustom,
  FilterValueNested,
  PowerSearchFilter,
  PartialFilter,
  PowerSearchEntity,
  DateTimeRange,
  DateTimeRangePart,
  DateRangeFilterPreset,
  RelativeDateFilterPreset,
  FieldDefinition,
  PowerSearchFieldType,
  PowerSearchFieldTypeToJS,
  InferData,
  PowerSearchDefInfo,
  PowerSearchFilterFor,
  PowerSearchItem,
  PowerSearchAuxData,
  EnumItem,
  OperatorTokenizationConfig,
  CheckboxProps,
  CollapsibleProps,
  ContextMenuProps,
  ElementSize,
  FieldControlProps,
  FieldControlSize,
  FieldStatus as FieldStatusInfo,
  FieldStatusType,
  DropdownMenuButtonProps,
  DropdownMenuProps,
  MenuItem,
  RadioGroupProps,
  RadioOption,
  SegmentedControlProps,
  SeparatorProps,
  SkeletonProps,
} from './props'

// Forms and data entry
/** Labeled control wrapper, exported under Astryx's component name. */
export { FormField as Field } from './components/forms/FormField.tsrx'
export { useFieldControl } from './components/forms/field-context'
/** Shared element-size cascade (Astryx `SizeContext`/`SizeProvider`/`useSize`). */
export { SizeContext, SizeProvider, useSize } from './components/layout/size-context'
export { FieldGroup } from './components/forms/FieldGroup.tsrx'
/** Form-field arrangement container (Astryx FormLayout). */
export { FormLayout } from './components/forms/FormLayout.tsrx'
export { InputGroup, InputGroupText } from './components/forms/InputGroup.tsrx'
/** Reusable labeled row, exported under Astryx's component name. */
export { Item } from './components/collections/Item.tsrx'
/** Content list + row (Astryx `List`/`ListItem` — not a virtualized list). */
export { List } from './components/collections/List.tsrx'
export { ListItem } from './components/collections/ListItem.tsrx'
/** Interactive 2D cell collection — React Aria `GridList`/`useGridList`. */
export { GridList } from './components/collections/GridList.tsrx'
export { useGridList } from './components/collections/use-grid-list.tsrx'
export type {
  UseGridListOptions,
  UseGridListResult,
} from './components/collections/use-grid-list.tsrx'

/** Bounded numeric entry, exported under Astryx's component name. */
export { InputNumber as NumberInput } from './components/forms/InputNumber.tsrx'
export { PinInput } from './components/forms/PinInput.tsrx'
/** Option picker, exported under Astryx's component name. */
export { Select as Selector } from './components/forms/Select.tsrx'
/** Multi-choice option picker, exported under Astryx's component name. */
export { SelectMenu as MultiSelector } from './internal/rendering/aliases.tsrx'
export { BaseTypeahead } from './components/forms/BaseTypeahead.tsrx'
export { Typeahead } from './components/forms/Typeahead.tsrx'
export { TypeaheadItem } from './components/forms/TypeaheadItem.tsrx'
export { createStaticSource } from './components/forms/typeahead-source'
export { Token } from './components/forms/Token.tsrx'
export { Tokenizer } from './components/forms/Tokenizer.tsrx'
export { ComplexSelector } from './components/collections/ComplexSelector.tsrx'
export { InputRating } from './components/forms/InputRating.tsrx'
/** Multi-choice checkbox list, exported under Astryx's component name. */
export { CheckboxGroup as CheckboxList } from './components/forms/CheckboxGroup.tsrx'
export { Calendar } from './components/forms/Calendar.tsrx'
export { DateInput } from './components/forms/DateInput.tsrx'
export { TimeInput } from './components/forms/TimeInput.tsrx'
export { DateTimeInput } from './components/forms/DateTimeInput.tsrx'
export { DateRangeInput } from './components/forms/DateRangeInput.tsrx'
export {
  useCalendarDays,
  useCalendarConstraints,
  useCalendarNavigation,
} from './components/forms/calendar-hooks.tsrx'

export { isSameDay, isDateInRange, getWeekNumber } from './components/forms/calendar-core'
export type { CalendarDay, CalendarMonthGrid } from './components/forms/calendar-core'
export type {
  UseCalendarDaysOptions,
  UseCalendarDaysReturn,
  UseCalendarConstraintsOptions,
  UseCalendarConstraintsReturn,
  UseCalendarNavigationOptions,
  UseCalendarNavigationReturn,
} from './components/forms/calendar-hooks.tsrx'

export type {
  CheckboxGroupProps,
  FieldGroupProps,
  FormLayoutProps,
  InputGroupProps,
  InputGroupTextProps,
  ItemComponent,
  ItemSlotProps,
  ListItemProps,
  ListProps,
  GridListProps,
  FormFieldProps,
  InputNumberProps,
  InputRatingProps,
  BaseTypeaheadProps,
  ComplexSelectorHandle,
  ComplexSelectorProps,
  ComplexSelectorRenderProps,
  ComplexSelectorRenderState,
  ComplexSelectorSize,
  ComplexSelectorVariant,
  PinInputProps,
  SearchableItem,
  SearchRequest,
  SearchSource,
  CreateStaticSourceOptions,
  SelectOption,
  SelectProps,
  SelectBaseProps,
  SelectSingleProps,
  SelectMultipleProps,
  TokenColor,
  TokenProps,
  TokenSize,
  TokenizerChange,
  TokenizerHandle,
  TokenizerOverflowBehavior,
  TokenizerProps,
  TokenizerSize,
  TypeaheadInputHandle,
  TypeaheadItemProps,
  TypeaheadKeyDownHandler,
  TypeaheadProps,
  CalendarProps,
  DateLocaleProps,
  DateInputMessages,
  CalendarSingleProps,
  CalendarRangeProps,
  CalendarHandle,
  DateInputProps,
  DateInputSize,
  DateInputFormat,
  DateInputPresentation,
  DateInputStatus,
  DateInputStatusType,
  DateRangeInputProps,
  DateRangeInputSize,
  DateRangeInputStatus,
  DateRangeInputStatusType,
  DateTimeInputProps,
  DateTimeInputSize,
  DateTimeInputHourFormat,
  DateTimeInputPresentation,
  DateTimeInputTimeIncrement,
  DateTimeInputTimeOptionInterval,
  DateTimeInputStatus,
  DateTimeInputStatusType,
  DayOfWeek,
  DayOfWeekName,
  DateRange,
  FieldStatusVariant,
  InputPresentation,
  ISODateString,
  ISODateTimeString,
  ISOInstantString,
  ISOTimeString,
  PickerPresentation,
  DateRangePreset,
  TimeInputProps,
  TimeInputSize,
  TimeInputHourFormat,
  TimeInputPresentation,
  TimeInputStatus,
  TimeInputStatusType,
} from './props'

// Navigation and command surfaces
/** Ancestor path trail, exported under Astryx's component name. */
export { AppShell } from './components/layout/AppShell.tsrx'
export { AppShellMobileContext } from './components/layout/AppShell.tsrx'
export {
  TopNav,
  TopNavHeading,
  TopNavItem,
  TopNavMenu,
  TopNavMegaMenu,
  TopNavMegaMenuItem,
  TopNavMegaMenuFeaturedCard,
} from './components/navigation/TopNav.tsrx'

export { TopNavRenderContext, useTopNavRenderMode } from './components/navigation/TopNav.tsrx'
export {
  SideNav,
  SideNavSection,
  SideNavHeading,
  SideNavItem,
  SideNavCollapseButton,
  useSideNavCollapse,
  SideNavRenderContext,
  useSideNavRenderMode,
} from './components/navigation/SideNav.tsrx'

export {
  MobileNav,
  MobileNavToggle,
  useAppShellMobile,
} from './components/navigation/MobileNav.tsrx'

export { NavIcon } from './components/navigation/NavIcon.tsrx'
export { NavHeadingMenu, NavHeadingMenuItem } from './components/navigation/NavMenu.tsrx'
export {
  NavHeadingMenuContext,
  NavHeadingCloseContext,
  useNavHeadingMenuContext,
  useNavHeadingCloseContext,
} from './components/navigation/NavMenu.tsrx'

export { TabList, Tab, TabMenu, useTabListContext } from './components/collections/TabList.tsrx'
export { Toolbar } from './components/layout/Toolbar.tsrx'
export { OverflowList } from './components/collections/OverflowList.tsrx'
export { useResizable, ResizeHandle } from './components/layout/Resizable'
export { pixel, percent } from './components/layout/resize-math'
export type {
  AppShellProps,
  AppShellMobileContextValue,
  AppShellVariant,
  AppShellBreakpoint,
  MobileNavConfig,
  MobileNavProps,
  MobileNavToggleProps,
  NavElementSize,
  NavHeadingMenuSize,
  NavHeadingCloseContextValue,
  NavHeadingMenuContextValue,
  NavHeadingMenuItemProps,
  NavHeadingMenuProps,
  NavIconProps,
  NavItemSize,
  OverflowItem,
  OverflowListProps,
  ResizableConfig,
  ResizableDirection,
  ResizablePercentSize,
  ResizablePixelSize,
  ResizableMinConfig,
  ResizableMaxConfig,
  ResizableRegionSizing,
  ResizableProps,
  ResizableRegion,
  ResizableRegionConfig,
  ResizableSize,
  ResizeHandleProps,
  SideNavCollapseButtonProps,
  SideNavCollapseState,
  SideNavCollapsibleConfig,
  SideNavControlledCollapsible,
  SideNavImperativeCollapseHandle,
  SideNavRenderMode,
  SideNavHeadingProps,
  SideNavItemProps,
  SideNavProps,
  SideNavSectionProps,
  SpacingStep,
  TabListContextValue,
  TabListLayout,
  TabListOverflow,
  TabListPattern,
  TabListSize,
  TabListProps,
  TabMenuOption,
  TabMenuProps,
  TabProps,
  ToolbarProps,
  ToolbarSize,
  ToolbarVariant,
  TopNavHeadingProps,
  TopNavItemProps,
  TopNavMenuItemData,
  TopNavMenuProps,
  TopNavMegaMenuFeaturedCardProps,
  TopNavMegaMenuItemProps,
  TopNavMegaMenuProps,
  TopNavProps,
  TopNavRenderMode,
  TopNavSlot,
  UseResizableMultiConfig,
  UseResizableSingleOptions,
  UseResizableSingleConfig,
} from './props'

export { Breadcrumb as Breadcrumbs, BreadcrumbItem } from './components/navigation/Breadcrumb.tsrx'
export { Pagination } from './components/collections/Pagination.tsrx'
export { Stepper } from './components/collections/Stepper.tsrx'
export { NavigationMenu } from './components/navigation/NavigationMenu.tsrx'
export { CommandPalette } from './components/overlays/CommandPalette.tsrx'
export type {
  BreadcrumbEntry,
  BreadcrumbItemProps,
  BreadcrumbMenuOption,
  BreadcrumbsVariant,
  BreadcrumbProps,
  CommandPaletteProps,
  CommandPaletteItem,
  CommandPaletteMenuItem,
  NavigationMenuItem,
  NavigationMenuProps,
  PaginationProps,
  StepperProps,
  StepperStep,
  StepProps,
  RadioListItemProps,
  CheckboxListItemProps,
  SegmentedControlItemProps,
  SelectorOptionProps,
  SelectPresentation,
  SelectVariant,
  SliderMark,
  FieldLabelProps,
  FieldStatusComponentProps,
} from './props'

// Content and display
export { Table } from './table/Table.tsrx'
export { TableHeader } from './table/Table.tsrx'
export { TableBody } from './table/Table.tsrx'
export { TableFooter } from './table/Table.tsrx'
export { TableRow } from './table/Table.tsrx'
export { TableCell } from './table/Table.tsrx'
export { TableHeaderCell } from './table/Table.tsrx'
export { TableSelectionToolbar } from './table/TableSelectionToolbar.tsrx'
export {
  proportional,
  generateColumns,
  resolveColumnWidths,
  defaultCellRenderer,
  capitalize,
  DEFAULT_MIN_COLUMN_WIDTH,
} from './table/column-utils'

export { paginateData } from './table/paginate-data'
export { useTableSelection, useTableSelectionState } from './table/use-table-selection.tsrx'
export { useTableSortable } from './table/use-table-sortable.tsrx'
export { useTableSortableState, sortTableData } from './table/use-table-sortable-state'
export { useTablePagination } from './table/use-table-pagination.tsrx'
export {
  useTableColumnSettings,
  useTableColumnSettingsState,
} from './table/use-table-column-settings'

export { useTableColumnResize } from './table/use-table-column-resize.tsrx'
export { useTableFilterState } from './table/use-table-filter-state'
export { useTableFiltering } from './table/use-table-filtering.tsrx'
export { useTableStickyColumns } from './table/use-table-sticky-columns.tsrx'
export { useTableGroupedRows } from './table/use-table-grouped-rows.tsrx'
export { useTableRowIndex } from './table/use-table-row-index.tsrx'
export { useTableRowStatus } from './table/use-table-row-status.tsrx'
export { useTableRowExpansion } from './table/use-table-row-expansion.tsrx'
export { useTableTreeState } from './table/use-table-tree-state.tsrx'
export { useTableTreeData } from './table/use-table-tree-data.tsrx'
export { toSearchFilters } from './table/to-search-filters'
export { TableContext } from './table/table-context'
export { Timeline } from './components/forms/Timeline.tsrx'
/** Expandable hierarchy, exported under Astryx's component name. */
export { Tree as TreeList } from './components/collections/Tree.tsrx'
export { Alert } from './components/overlays/Alert.tsrx'
export { Card } from './components/actions/Card.tsrx'
export { Chip } from './components/actions/Chip.tsrx'
export { Kbd } from './components/content/Kbd.tsrx'
/** Empty-state block, exported under Astryx's component name. */
export { Empty as EmptyState } from './components/feedback/Empty.tsrx'
export { Banner } from './components/feedback/Banner.tsrx'
export { User } from './components/content/User.tsrx'
export { ProgressGroup } from './components/feedback/ProgressGroup.tsrx'
export type {
  AlertProps,
  BannerProps,
  BannerStatus,
  BadgeVariant,
  AvatarSize,
  AvatarStatusDotProps,
  AvatarStatusDotVariant,
  AvatarGroupOverflowProps,
  LayoutFooterProps,
  LayoutPanelProps,
  GridSpanProps,
  GridResponsiveColumns,
  CollapsibleGroupProps,
  CardProps,
  ChipProps,
  EmptyProps,
  KbdProps,
  ProgressGroupProps,
  TableColumn,
  TableColumnAlign,
  TableVerticalAlign,
  TableDensity,
  TableDividers,
  TableTextOverflow,
  TableSortableColumnConfig,
  TableFilterFieldRef,
  ColumnWidth,
  ProportionalWidth,
  PixelWidth,
  TableProps,
  TableHeaderProps,
  TableBodyProps,
  TableFooterProps,
  TableRowProps,
  TableCellProps,
  TableHeaderCellProps,
  TableSelectionToolbarProps,
  TimelineItem,
  TimelineProps,
  TreeListNode,
  TreeProps,
  UserProps,
} from './props'

export type {
  TablePlugin,
  TableRenderProps,
  TableHostProps,
  HeaderRowRenderProps,
  HeaderCellRenderProps,
  BodyRowRenderProps,
  BodyCellRenderProps,
  ScrollWrapperRenderProps,
  TableContextAction,
  TableContextActions,
  TableContextValue,
  TableSelectionState,
  TableSortState,
  TableSortEntry,
  TableSortDirection,
  TableSortComparator,
  TableFilterState,
  TableFilterValue,
  TableFilterVariant,
  UseTableStickyColumnsConfig,
  UseTableGroupedRowsConfig,
  UseTableGroupedRowsResult,
  UseTableRowExpansionConfig,
  UseTableTreeDataConfig,
  TableTreeRowMeta,
  TableRowStatus,
  TableRowStatusColor,
  TableSemanticRowStatus,
} from './table/types'

export type {
  UseTableSelectionConfig,
  UseTableSelectionStateConfig,
  UseTableSelectionStateResult,
} from './table/use-table-selection.tsrx'

export type { UseTableSortableConfig } from './table/use-table-sortable.tsrx'
export type {
  UseTableSortableStateConfig,
  UseTableSortableStateResult,
} from './table/use-table-sortable-state'

export type { UseTablePaginationConfig } from './table/use-table-pagination.tsrx'
export type {
  ColumnSettingsOption,
  UseTableColumnSettingsConfig,
  UseTableColumnSettingsStateConfig,
  UseTableColumnSettingsStateReturn,
} from './table/use-table-column-settings'

export type { UseTableColumnResizeConfig } from './table/use-table-column-resize.tsrx'
export type { UseTableFilteringConfig } from './table/use-table-filtering.tsrx'
export type { UseTableRowIndexConfig } from './table/use-table-row-index.tsrx'
export type { UseTableRowStatusConfig } from './table/use-table-row-status.tsrx'
export type {
  UseTableTreeStateConfig,
  UseTableTreeStateResult,
} from './table/use-table-tree-state.tsrx'

export type { UseTableFilterStateResult } from './table/use-table-filter-state'
export type { ResolvedColumnWidth, ResolvedColumnWidths } from './table/column-utils'

// Links, input, scrolling, media, and overlays
export { Link } from './components/navigation/Link.tsrx'
export { NavLink } from './components/navigation/NavLink.tsrx'
/** LinkProvider + useLinkComponent — the subtree link-component injection
 *  contract (Astryx `Link` family). */
export { LinkProvider } from './components/navigation/LinkProvider.tsrx'
export { useLinkComponent } from './components/navigation/use-link-component.tsrx'
export { LinkContext } from './components/navigation/link-context'
export { TextInput } from './components/forms/TextInput.tsrx'
export { TextArea } from './components/forms/TextArea.tsrx'
export { SearchInput } from './components/forms/SearchInput.tsrx'
export { SegmentedControl } from './components/forms/SegmentedControl.tsrx'
/** Scrollable region with axis-aware accessibility — Astryx
 *  `ScrollableArea`. */
export { ScrollableArea } from './components/layout/ScrollableArea.tsrx'
export { useScrollableArea } from './components/layout/use-scrollable-area.tsrx'
export { VirtualList } from './components/collections/VirtualList.tsrx'
export type { VirtualListProps, VirtualListHandle, VirtualListScrollOptions } from './props'
export { Image } from './components/media/Image.tsrx'
/** RGBA pixels → ThumbHash bytes (Evan Wallace reference port; inputs
 *  ≤100px). Compute a placeholder client-side at upload time and store it
 *  with the image metadata — the server never has to decode user uploads. */
export {
  rgbaToThumbHash,
  /** RGBA pixels → `thumbhash:<base64>` — the form `Image.placeholder`
   *  accepts directly. */
  rgbaToThumbHashUri,
} from './components/media/hash-image'

/** Image source → `thumbhash:<base64>` URI — decode, ≤100px scale, RGBA
 *  extract, encode. Same src grammar as `Image`; compute at pick/upload
 *  time and store beside the image. */
export { thumbHashUri } from './components/media/thumbhash'
export { WebView } from './components/media/WebView.tsrx'
export { postToHost } from './components/media/webview-post'
export type {
  WebViewContentSize,
  WebViewHandle,
  WebViewLoadEvent,
  WebViewMessageEvent,
  WebViewProps,
} from './props'

export { Overlay } from './components/overlays/Overlay.tsrx'
export { Popover } from './components/overlays/Popover.tsrx'
/** Anchored-layer primitive — anchor-relative (context) or fixed x/y
 *  overlay content (Astryx `useLayer`). */
export { useLayer } from './components/overlays/use-layer.tsrx'
export { usePopover } from './components/overlays/use-popover.tsrx'
export { useTooltip } from './components/overlays/use-tooltip.tsrx'
export { useMediaQuery$ } from './internal/platform/use-media-query.tsrx'
export {
  LayerProvider,
  LayerContext,
  useLayerContext,
} from './components/overlays/layer-provider.tsrx'

export { Dialog, DialogHeader } from './components/overlays/Dialog.tsrx'
export { useImperativeDialog } from './components/overlays/use-imperative-dialog.tsrx'
export { AlertDialog } from './components/overlays/AlertDialog.tsrx'
export { useImperativeAlertDialog } from './components/overlays/use-imperative-alert-dialog.tsrx'
export { HoverCard } from './components/overlays/HoverCard.tsrx'
export { useHoverCard } from './components/overlays/use-hover-card.tsrx'
export { Tooltip } from './components/overlays/Tooltip.tsrx'
export { Carousel } from './components/layout/Carousel.tsrx'
export { Lightbox } from './components/overlays/Lightbox.tsrx'
export { useLightbox } from './components/overlays/use-lightbox.tsrx'
export { Toast } from './components/overlays/Toast.tsrx'
export { ToastViewport } from './components/overlays/toast-viewport.tsrx'
export { showToast, useToast } from './components/overlays/toast-service.tsrx'
export type {
  AlertDialogProps,
  DialogHeaderProps,
  DialogOptions,
  DialogPosition,
  DialogProps,
  DialogPurpose,
  DialogVariant,
  ImperativeAlertDialogReturn,
  ImperativeDialogReturn,
  HoverCardAlignment,
  HoverCardFocusTrigger,
  HoverCardOptions,
  HoverCardPlacement,
  HoverCardProps,
  HoverCardReturn,
  HoverCardTouchTrigger,
  CarouselHandle,
  CarouselProps,
  LightboxMedia,
  LightboxMediaType,
  LightboxProps,
  LightboxTriggerProps,
  UseLightboxOptions,
  UseLightboxReturn,
  OverlayProps,
  PopoverAnchorRef,
  PopoverProps,
  PopoverPlacement,
  PopoverAlignment,
  ContextLayerOptions,
  ContextLayerReturn,
  ContextRenderProps,
  FixedLayerOptions,
  FixedLayerReturn,
  FixedRenderProps,
  LayerAlignment,
  LayerOptions,
  LayerPlacement,
  LayerReturn,
  ScrollAxis,
  ScrollAxisState,
  ScrollKeyboardAccess,
  ScrollOverscroll,
  ScrollStickyContainment,
  ScrollableAreaHandle,
  ScrollViewportAxisMetrics,
  ScrollViewportMetrics,
  ScrollableAreaProps,
  ScrollableAreaState,
  UseScrollableAreaContentProps,
  UseScrollableAreaOptions,
  UseScrollableAreaResult,
  UseScrollableAreaViewportProps,
  ShowToastFn,
  ToastCollisionBehavior,
  ToastContentRenderFn,
  ToastContentRenderProps,
  ToastDismissFn,
  ToastDismissReason,
  ToastHandle,
  ToastEntry,
  ToastOptions,
  ToastPosition,
  ToastProps,
  ToastType,
  ToastViewportProps,
  LayerContextValue,
  LayerProviderProps,
  LayerToastConfig,
  TooltipFocusTrigger,
  TooltipTouchTrigger,
  TooltipOptions,
  TooltipReturn,
  UsePopoverOptions,
  UsePopoverReturn,
  TooltipProps,
} from './props'

// Animation, theme, styling, and host services
export { useAnimation } from './internal/platform/anim.tsrx'
export type { AnimatedValue, AnimationResult } from './props'
export {
  useThemeScheme,
  getThemeScheme,
  useThemePreference,
  setThemePreference,
  getThemePreference,
  onThemeSchemeChange,
} from './theme/theme-scheme'

export type { ThemePreference, ThemeScheme } from './theme/theme-scheme'
export { themeSchemeClasses, applyThemeClasses } from './theme/theme-host'
export type { ThemeClassHost } from './theme/theme-host'

/** Astryx-style named themes: `defineTheme` builds a flat token map, `Theme`
 *  stamps it on a subtree (nestable, mode-aware), `useTheme` reads resolved
 *  token values for non-CSS consumers. */
export { Theme } from './theme/Theme.tsrx'
export type { ThemeProps } from './theme/Theme.tsrx'
export {
  defineTheme,
  isDefinedTheme,
  registerTheme,
  getRegisteredTheme,
  getRegisteredThemes,
  resolveThemeToken,
  resolveThemeTokens,
  defaultThemeTokens,
} from './theme/defined-theme'

export { generateThemeCss } from './theme/theme-css'
export type {
  DefineThemeInput,
  DefinedTheme,
  TokenValue,
  ThemeMode,
  ResolveThemeTokensOptions,
} from './theme/defined-theme'

export { useTheme, useThemeName } from './theme/use-theme.tsrx'
export type { UseThemeReturn } from './theme/use-theme.tsrx'

export { useColorScheme, getColorScheme } from './theme/colorScheme'
export type { ColorScheme } from './theme/colorScheme'
export { styled } from './internal/layout/styled.tsrx'
export { openWindow } from './internal/platform/windows'

// Screens, visual controls, and icons
export { Screen } from './components/layout/Screen.tsrx'
export { Tabs } from './components/collections/Tabs.tsrx'
export type { TabSpec } from './components/collections/Tabs.tsrx'
export { Switch } from './components/forms/Switch.tsrx'
export { RadioListItem } from './components/forms/RadioListItem.tsrx'
export { CheckboxListItem } from './components/forms/CheckboxListItem.tsrx'
export { SegmentedControlItem } from './components/forms/SegmentedControlItem.tsrx'
export { SelectorOption } from './components/forms/SelectorOption.tsrx'
export { Step } from './components/collections/Step.tsrx'
export { FieldLabel } from './components/forms/FieldLabel.tsrx'
export { FieldStatus } from './components/forms/FieldStatus.tsrx'
export { useGridFocus } from './components/collections/use-grid-focus'
export type { GridFocusOptions, GridFocusResult } from './components/collections/use-grid-focus'
export { SafeArea } from './components/layout/SafeArea.tsrx'
export { KeyboardAvoiding } from './components/layout/KeyboardAvoiding.tsrx'
export { useSafeAreaInsets } from './components/layout/safeAreaInsets.tsrx'
export type { SafeAreaInsets } from './components/layout/safeAreaInsets.tsrx'
export { useMeasure$ } from './components/layout/useMeasure.tsrx'
export type {
  MeasureBounds,
  MeasureResult,
  UseKeyboardInsetOptions,
  UseMeasureOptions,
} from './props'

/** Loading indicator, exported under Astryx's component name. */
export { ActivityIndicator as Spinner } from './components/feedback/ActivityIndicator.tsrx'
export { Meter } from './components/feedback/Meter.tsrx'
export { Slider } from './components/forms/Slider.tsrx'
/** Color suite — React Aria counterparts (fixed-composition ColorPicker). */
export { ColorArea } from './components/forms/ColorArea.tsrx'
export { ColorSlider } from './components/forms/ColorSlider.tsrx'
export { ColorSwatch } from './components/forms/ColorSwatch.tsrx'
export { ColorField } from './components/forms/ColorField.tsrx'
export { ColorPicker } from './components/forms/ColorPicker.tsrx'
export { Icon } from './components/media/Icon.tsrx'
export { IconRegistryProvider } from './components/media/IconRegistryProvider.tsrx'
export { Heading } from './components/content/Heading.tsrx'
export { BalancedText } from './components/content/BalancedText.tsrx'
export { createIconRegistry, registerIcon, registerIcons } from './components/media/icons'
export type { IconGlyph, IconRegistry } from './components/media/icons'
export type {
  BuiltinIconName,
  IconName,
  IconNameRegistry,
  IconRegistryProviderProps,
} from './props'

export type {
  ActivityIndicatorProps,
  HeadingProps,
  BalancedTextProps,
  IconProps,
  MeterProps,
  RefreshProps,
  SearchInputProps,
  SliderProps,
  ColorAreaProps,
  ColorBaseProps,
  ColorFieldProps,
  ColorPickerProps,
  ColorSliderProps,
  ColorSwatchProps,
  ColorValueProps,
  StyledClass,
  StyledDef,
  StyledVariant,
  StyledVariantSelection,
} from './props'

// Platform state
export { isNative } from './internal/platform/platform'

export type {
  LinkComponentType,
  LinkProps,
  LinkProviderProps,
  NavLinkComponentType,
  NavLinkProps,
  NavigationActivationEvent,
  NavigationTargetProps,
  NavigationLinkTargetProps,
  RouteBoundaryProps,
  RouteContext,
  RouteDiagnostic,
  RouteDiagnosticCode,
  RouteErrorBoundaryProps,
  RouteHead,
  RouteHeadExport,
  RouteHeadArgs,
  RouteHeadFn,
  RouteMeta,
  RouteManifest,
  RouteManifestJson,
  RouteJson,
  RouteDataMode,
  RouteNameOfPath,
  RouteParamsFromSpecs,
  RoutePathParams,
  RoutePresentationsFromSpecs,
  RouteSpec,
  RouteSpecParams,
  RouteSpecSet,
  ManifestRouteNames,
  ManifestRouteParams,
  ManifestRoutePresentations,
  SpecRouteInfo,
  ScreenTable,
  ModalOpenResult,
  OpenWindowOptions,
  WindowHandle,
} from './props'

// Focus hooks — React Aria useFocus/useFocusRing/useFocusVisible/
// useFocusWithin/useLandmark counterparts. Modality tracking and landmark
// cycling are web leaves; native leaves keep the same API shape.
export { useFocus, useFocusRing } from './internal/accessibility/use-focus.tsrx'
export type {
  FocusEventPayload,
  UseFocusOptions,
  UseFocusRingResult,
} from './internal/accessibility/use-focus.tsrx'

export { useFocusVisible, isFocusVisible } from './internal/accessibility/use-focus-visible.tsrx'
export type {
  FocusInputModality,
  UseFocusVisibleResult,
} from './internal/accessibility/use-focus-visible.tsrx'

export { useFocusWithin } from './internal/accessibility/use-focus-within.tsrx'
export type {
  UseFocusWithinOptions,
  UseFocusWithinResult,
} from './internal/accessibility/use-focus-within.tsrx'

export { useLandmark } from './internal/accessibility/use-landmark.tsrx'
export type { UseLandmarkOptions, LandmarkProps } from './internal/accessibility/use-landmark.tsrx'

// Small React Aria utility counterparts — prop/ref/keyboard/clipboard.
export { mergeProps } from './internal/layout/merge-props'
export { useKeyboardInset } from './internal/keyboard/use-keyboard-inset.tsrx'
export { useKeyboard } from './internal/keyboard/use-keyboard'
export type {
  KeyboardEvent,
  UseKeyboardOptions,
  UseKeyboardResult,
} from './internal/keyboard/use-keyboard'

export { useObjectRef } from './internal/accessibility/use-object-ref'
export { useClipboard } from './internal/platform/use-clipboard.tsrx'
export type {
  UseClipboardOptions,
  UseClipboardResult,
} from './internal/platform/use-clipboard.tsrx'

export { copyText } from './internal/platform/clipboard-write'
export { refList, mergedRef } from './internal/accessibility/ref-list'
export type { FlatRef } from './internal/accessibility/ref-list'

export { BottomSheet } from './components/overlays/BottomSheet.tsrx'
export { openBottomSheet, closeBottomSheet } from './components/overlays/bottom-sheet-service'
export type {
  BottomSheetHandle,
  BottomSheetOpenOptions,
  BottomSheetProps,
  BottomSheetSnapPoint,
  OpenBottomSheet,
} from './props'

// Indicators — decorative state visuals (checkbox box, radio circle,
// selection mark) and the registry that replaces them by name.
export { CheckboxIndicator, CheckIndicator, RadioIndicator } from './components/feedback/indicators'
export {
  defaultIndicators,
  getIndicator,
  registerIndicator,
  registerIndicators,
  indicatorScope,
} from './components/feedback/indicators'

export { useIndicator } from './components/feedback/use-indicator.tsrx'

export type {
  IndicatorComponent,
  IndicatorFamily,
  IndicatorFamilyMap,
  IndicatorMap,
  IndicatorName,
  IndicatorNameOfFamily,
  IndicatorPosition,
  IndicatorRegistry,
  IndicatorSize,
  IndicatorState,
} from './props'

export type {
  AccessibilityProps,
  AbsoluteProps,
  AspectRatioFit,
  AspectRatioProps,
  AspectRatioShape,
  ButtonVariant,
  CenterAxis,
  CenterProps,
  DividerProps,
  Elevation,
  FlexContainerProps,
  FormLayoutDirection,
  FormOptionality,
  HStackProps,
  VStackProps,
  IndicatorProps,
  InputGroupSize,
  ItemProps,
  ListDensity,
  ListMarkerStyle,
  ListStyle,
  LayoutContentProps,
  LayoutHeaderProps,
  LayoutHeight,
  LayoutProps,
  LayoutRole,
  SectionDividerSide,
  SectionProps,
  SectionVariant,
  SizeValue,
  StackAlignment,
  StackCrossAlignment,
  StackDirection,
  StackItemCrossAlignSelf,
  StackItemProps,
  StackItemSize,
  StackMainAlignment,
  StackPaddingProps,
  StackSizeProps,
  StackWrap,
  VisuallyHiddenProps,
  FocusScopeProps,
  FocusScopeCapabilities,
  CheckboxInputProps,
  CheckboxListProps,
  RadioListProps,
  FieldProps,
  NumberInputProps,
  SelectorProps,
  MultiSelectorProps,
  AccordionBaseProps,
  AccordionSingleProps,
  AccordionMultipleProps,
  BreadcrumbsProps,
  TreeListProps,
  EmptyStateProps,
  SpinnerProps,
  GridProps,
  GridTrack,
  GridTrackList,
  ImageProps,
  ImageContentFit,
  ImageContentPosition,
  ImageContentPositionObject,
  ImageContentPositionString,
  ImageContentPositionValue,
  ImageDecoding,
  ImageSourceLike,
  KeyboardAvoidingProps,
  LayoutChildProps,
  PlainDate,
  PressableProps,
  RichTextProps,
  RichTextSpanProps,
  Role,
  RowProps,
  ScreenProps,
  SafeAreaEdge,
  SafeAreaProps,
  SharedDateFormat,
  SpacerProps,
  StackProps,
  SwitchProps,
  TabsProps,
  TextAreaProps,
  TextInputHandle,
  TextInputProps,
  TextProps,
  TestIDProps,
  CornerSurfaceProps,
  ViewProps,
} from './props'

// ---------- content display (Astryx parity) ----------
export { Blockquote } from './components/content/Blockquote.tsrx'
export { Code } from './components/content/Code.tsrx'
export { CodeBlock } from './components/content/CodeBlock.tsrx'
export { MetadataList } from './components/content/MetadataList.tsrx'
export { MetadataListItem } from './components/content/MetadataListItem.tsrx'
export { Thumbnail } from './components/media/Thumbnail.tsrx'
export { ProgressBar } from './components/feedback/ProgressBar.tsrx'
export { StatusDot } from './components/feedback/StatusDot.tsrx'
export { Timestamp } from './components/forms/Timestamp.tsrx'
export { Timer } from './components/forms/Timer.tsrx'
export { Citation } from './components/content/Citation.tsrx'
export { Outline } from './components/collections/Outline.tsrx'
export type {
  BlockquoteProps,
  CodeProps,
  CodeColor,
  CodeSize,
  CodeBlockProps,
  MetadataListProps,
  MetadataListItemProps,
  MetadataListColumns,
  MetadataListLabelConfig,
  ThumbnailProps,
  ProgressBarProps,
  ProgressBarMark,
  ProgressBarVariant,
  ProgressBarVariantMap,
  StatusDotProps,
  StatusDotVariant,
  StatusDotVariantMap,
  TimestampProps,
  TimestampValueUnit,
  TimestampFormat,
  TimestampTooltipEntry,
  TimestampTooltipFormat,
  TimerProps,
  TimerFormat,
  CitationProps,
  CitationSource,
  OutlineProps,
  OutlineItem,
  OutlineFromViewCapabilities,
  TextType,
  TextSize,
  TextColor,
  TextWeight,
} from './props'

export {
  DropdownMenuItem,
  DropdownMenuLink,
  DropdownMenuSection,
  DropdownMenuSeparator,
  DropdownMenuDivider,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSubMenu,
} from './components/overlays/MenuParts.tsrx'

export {
  DropdownMenuItem as ContextMenuItem,
  DropdownMenuLink as ContextMenuLink,
  DropdownMenuSection as ContextMenuSection,
  DropdownMenuSeparator as ContextMenuSeparator,
  DropdownMenuDivider as ContextMenuDivider,
  DropdownMenuCheckboxItem as ContextMenuCheckboxItem,
  DropdownMenuRadioGroup as ContextMenuRadioGroup,
  DropdownMenuRadioItem as ContextMenuRadioItem,
  DropdownMenuSubMenu as ContextMenuSubMenu,
} from './components/overlays/MenuParts.tsrx'

export {
  DropdownMenuItem as BreadcrumbMenuItem,
  DropdownMenuLink as BreadcrumbMenuLink,
  DropdownMenuSection as BreadcrumbMenuSection,
  DropdownMenuSeparator as BreadcrumbMenuSeparator,
  DropdownMenuDivider as BreadcrumbMenuDivider,
  DropdownMenuCheckboxItem as BreadcrumbMenuCheckboxItem,
  DropdownMenuRadioGroup as BreadcrumbMenuRadioGroup,
  DropdownMenuRadioItem as BreadcrumbMenuRadioItem,
  DropdownMenuSubMenu as BreadcrumbMenuSubMenu,
} from './components/overlays/MenuParts.tsrx'

export { DropdownMenuContext, useDropdownMenuContext } from './components/overlays/menu-context'
export type {
  MenuOption,
  MenuItemData,
  MenuActionData,
  MenuLinkData,
  MenuSectionData,
  MenuSeparatorData,
  MenuSubMenuData,
  MenuDividerData,
  MenuCheckboxData,
  MenuRadioOptionData,
  MenuRadioGroupData,
  MenuItemProps,
  MenuLinkProps,
  MenuSectionProps,
  MenuCheckboxItemProps,
  MenuRadioGroupProps,
  MenuRadioItemProps,
  MenuDividerProps,
  MenuSeparatorProps,
  MenuSubMenuProps,
  MenuContextValue,
} from './props'

export type {
  MenuItemProps as DropdownMenuItemProps,
  MenuLinkProps as DropdownMenuLinkProps,
  MenuSectionProps as DropdownMenuSectionProps,
  MenuSeparatorProps as DropdownMenuSeparatorProps,
  MenuDividerProps as DropdownMenuDividerProps,
  MenuCheckboxItemProps as DropdownMenuCheckboxItemProps,
  MenuRadioGroupProps as DropdownMenuRadioGroupProps,
  MenuRadioItemProps as DropdownMenuRadioItemProps,
  MenuSubMenuProps as DropdownMenuSubMenuProps,
} from './props'

export type {
  MenuItemProps as ContextMenuItemProps,
  MenuLinkProps as ContextMenuLinkProps,
  MenuSectionProps as ContextMenuSectionProps,
  MenuSeparatorProps as ContextMenuSeparatorProps,
  MenuDividerProps as ContextMenuDividerProps,
  MenuCheckboxItemProps as ContextMenuCheckboxItemProps,
  MenuRadioGroupProps as ContextMenuRadioGroupProps,
  MenuRadioItemProps as ContextMenuRadioItemProps,
  MenuSubMenuProps as ContextMenuSubMenuProps,
} from './props'

export type {
  MenuItemProps as BreadcrumbMenuItemProps,
  MenuLinkProps as BreadcrumbMenuLinkProps,
  MenuSectionProps as BreadcrumbMenuSectionProps,
  MenuSeparatorProps as BreadcrumbMenuSeparatorProps,
  MenuDividerProps as BreadcrumbMenuDividerProps,
  MenuCheckboxItemProps as BreadcrumbMenuCheckboxItemProps,
  MenuRadioGroupProps as BreadcrumbMenuRadioGroupProps,
  MenuRadioItemProps as BreadcrumbMenuRadioItemProps,
  MenuSubMenuProps as BreadcrumbMenuSubMenuProps,
} from './props'

export { useImperativeBottomSheet } from './components/overlays/use-imperative-bottom-sheet.tsrx'

export { RouteOutlet } from './routing/RouteOutlet.tsrx'

export type { ImperativeBottomSheetReturn, RouteOutletProps } from './props'

// Registry interfaces must share the props symbol for generated augmentation.
export type { AppRouteContracts, AppRouteStacks, AppRouteTransitions } from './props'

export { useContainerReveal } from './components/layout/use-container-reveal.tsrx'
export type { UseContainerRevealOptions, UseContainerRevealReturn } from './props'
export { useImageMode } from './components/media/use-image-mode.tsrx'
export type { UseImageModeOptions, ImageSampleRegion } from './props'

export { InternationalizationProvider } from './components/forms/InternationalizationProvider.tsrx'
export {
  useLocale,
  useDirection,
  useTranslator,
  getLocaleDirection,
  frFR,
} from './internal/platform/internationalization'

export type { InternationalizationProviderProps, InternationalizationMessages } from './props'
export { useAnnounce } from './components/content/use-announce'
export type { AnnouncePoliteness } from './components/content/use-announce'

export { Drawer } from './components/overlays/drawer/Drawer.tsrx'
export type { DrawerProps } from './props'
