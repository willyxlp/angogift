import { AnchorHTMLAttributes, forwardRef } from 'react';

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean; scroll?: boolean; replace?: boolean };

const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, prefetch: _p, scroll: _s, replace: _r, ...rest }, ref) {
  const external = /^(https?:|mailto:|tel:)/.test(href);
  return <a ref={ref} href={external ? href : '#' + href} {...rest} />;
});
export default Link;
