import { Children, isValidElement, type ReactNode } from 'react';

interface ControlProps {
  readonly children?: ReactNode;
  readonly id?: string;
  readonly 'aria-label'?: string;
  readonly 'aria-labelledby'?: string;
  readonly disabled?: boolean;
  readonly onClick?: () => void;
  readonly onKeyDown?: (event: unknown) => void;
  readonly onBlur?: () => void;
}

/** Finds controls by their public markup instead of their position in the element tree. */
export function findControl(
  tree: ReactNode,
  matches: (props: ControlProps) => boolean,
  renderStatelessChildren = false,
): ControlProps | undefined {
  for (const node of Children.toArray(tree)) {
    if (!isValidElement<ControlProps>(node)) continue;
    if (matches(node.props)) return node.props;
    const children = renderStatelessChildren && typeof node.type === 'function'
      ? (node.type as (props: ControlProps) => ReactNode)(node.props) : node.props.children;
    const match = findControl(children, matches, renderStatelessChildren);
    if (match) return match;
  }
  return undefined;
}
