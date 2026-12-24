import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, View, type GestureResponderEvent } from 'react-native';

const MOST = 5;
/** After a double tap. */
const CLOSER = 2.5;
/** In milliseconds. A second tap within this time is a double tap. */
const DOUBLE = 250;
const STILL = 10;

type Props = {
  /** The size of the screen part that it fills. */
  width: number;
  height: number;
  /** Width divided by height of the picture. */
  shape: number;
  /** Goes back to the normal size when this is false. */
  active: boolean;
  /** While it is true, a finger moves the picture and must not turn the page. */
  onZoom: (zoomed: boolean) => void;
  onTap: () => void;
  children: ReactNode;
};

type Point = { x: number; y: number };

/** Two fingers make the picture larger, one finger moves a large picture, and a double tap goes closer or back. */
export function Zoomable(props: Props) {
  const latest = useRef(props);
  latest.current = props;
  const values = useRef({ scale: new Animated.Value(1), x: new Animated.Value(0), y: new Animated.Value(0) }).current;
  const zoom = useMemo(() => makeZoom(values, latest), [values]);
  const { width, height, active, children } = props;
  useEffect(() => {
    if (!active) zoom.reset();
  }, [active, zoom]);
  // The user turned the phone, so the edges are somewhere else.
  useEffect(() => {
    if (zoom.reset()) latest.current.onZoom(false);
  }, [width, height, zoom]);
  return (
    <View {...zoom.handlers} style={[styles.frame, { width, height }]}>
      <Animated.View style={{ width, height, transform: [{ translateX: values.x }, { translateY: values.y }, { scale: values.scale }] }}>{children}</Animated.View>
    </View>
  );
}

function makeZoom(values: { scale: Animated.Value; x: Animated.Value; y: Animated.Value }, props: { current: Props }) {
  // Everything is measured from the middle of the screen part.
  let now = { scale: 1, x: 0, y: 0 };
  let before: { fingers: number; middle: Point; apart: number } | null = null;
  let down: (Point & { time: number }) | null = null;
  let tapped: (Point & { timer: ReturnType<typeof setTimeout> }) | null = null;

  /** Keeps the picture on the screen: its edge can't move further in than the edge of the screen. */
  const limit = (next: typeof now) => {
    const { width, height, shape } = props.current;
    const wide = shape > width / height;
    const [w, h] = wide ? [width, width / shape] : [height * shape, height];
    const most = (size: number, room: number) => Math.max(0, (size * next.scale - room) / 2);
    const between = (value: number, edge: number) => Math.min(edge, Math.max(-edge, value));
    return { scale: next.scale, x: between(next.x, most(w, width)), y: between(next.y, most(h, height)) };
  };
  const show = (next: typeof now, animate = false) => {
    now = limit(next);
    const parts = (['scale', 'x', 'y'] as const);
    if (animate) Animated.parallel(parts.map(part => Animated.timing(values[part], { toValue: now[part], duration: 200, useNativeDriver: true }))).start();
    else parts.forEach(part => values[part].setValue(now[part]));
  };
  /** The point under `at` stays under the fingers. */
  const around = (at: Point, scale: number, from = at) => {
    const grow = scale / now.scale;
    return { scale, x: at.x - (from.x - now.x) * grow, y: at.y - (from.y - now.y) * grow };
  };
  const place = ({ pageX, pageY }: { pageX: number; pageY: number }): Point => ({ x: pageX - props.current.width / 2, y: pageY - props.current.height / 2 });

  const move = ({ nativeEvent: { touches } }: GestureResponderEvent) => {
    const [a, b] = touches.map(place);
    if (!a) return;
    const middle = b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a;
    const apart = b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 1;
    // When a finger is added or lifted, the picture must not jump.
    if (before?.fingers === touches.length) {
      const scale = Math.min(MOST, Math.max(1, now.scale * (apart / before.apart)));
      show(around(middle, scale, before.middle));
    }
    before = { fingers: touches.length, middle, apart };
  };
  const end = () => {
    before = null;
    if (now.scale < 1.05) show({ scale: 1, x: 0, y: 0 }, true);
    props.current.onZoom(now.scale > 1);
  };

  const tap = (at: Point) => {
    if (tapped) {
      clearTimeout(tapped.timer);
      tapped = null;
      show(now.scale > 1 ? { scale: 1, x: 0, y: 0 } : around(at, CLOSER), true);
      props.current.onZoom(now.scale > 1);
      return;
    }
    const timer = setTimeout(() => {
      tapped = null;
      props.current.onTap();
    }, DOUBLE);
    tapped = { ...at, timer };
  };

  const responder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: ({ nativeEvent: { touches } }, { dx, dy }) => touches.length > 1 || (now.scale > 1 && Math.hypot(dx, dy) > 2),
    onPanResponderMove: move,
    onPanResponderRelease: end,
    onPanResponderTerminate: end,
    onPanResponderTerminationRequest: () => false,
  });
  return {
    handlers: {
      ...responder.panHandlers,
      onTouchStart: ({ nativeEvent }: GestureResponderEvent) => {
        // Early, or the list would already turn the page.
        if (nativeEvent.touches.length > 1) props.current.onZoom(true);
        down = nativeEvent.touches.length > 1 ? null : { ...place(nativeEvent), time: Date.now() };
      },
      onTouchEnd: ({ nativeEvent }: GestureResponderEvent) => {
        const at = place(nativeEvent);
        if (down && Date.now() - down.time < DOUBLE && Math.hypot(at.x - down.x, at.y - down.y) < STILL) tap(at);
        down = null;
        if (!nativeEvent.touches.length && !before) props.current.onZoom(now.scale > 1);
      },
      onTouchCancel: () => {
        down = null;
      },
    },
    /** Says whether the picture was larger. */
    reset: () => {
      const larger = now.scale > 1;
      if (larger) show({ scale: 1, x: 0, y: 0 });
      return larger;
    },
  };
}

const styles = StyleSheet.create({ frame: { overflow: 'hidden' } });
