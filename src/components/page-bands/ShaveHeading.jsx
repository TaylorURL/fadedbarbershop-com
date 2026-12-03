import useInViewport from '@hooks/scroll/useInViewport.js';

export default function ShaveHeading({ as: Tag = 'h2', className = '', children }) {
  const { ref, shown, instant } = useInViewport({ rootMargin: '-10% 0px -10% 0px' });

  return (
    <Tag
      ref={ref}
      data-shown={shown ? 'true' : 'false'}
      className={`shave-in ${className}`}
      style={instant ? { transition: 'none' } : undefined}
    >
      {children}
    </Tag>
  );
}
