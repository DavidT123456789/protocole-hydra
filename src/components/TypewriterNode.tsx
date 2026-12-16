import React, { useState, useEffect, useMemo } from 'react';
import { useReducedMotion } from 'motion/react';
import { soundManager } from '../utils/soundManager';

interface TypewriterNodeProps {
  content: React.ReactNode;
  contentKey: string;
  skipRequested: boolean;
  typingDelayMs?: number;
  onTypingStateChange?: (isTyping: boolean) => void;
}

function getNodeLength(node: React.ReactNode): number {
  if (typeof node === 'string' || typeof node === 'number') return String(node).length;
  if (Array.isArray(node)) return node.reduce((acc, n) => acc + getNodeLength(n), 0);
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    if (node.props && node.props.children) return getNodeLength(node.props.children);
    return 1;
  }
  return 0;
}

export default function TypewriterNode({
  content,
  contentKey,
  skipRequested,
  typingDelayMs = 0,
  onTypingStateChange,
}: TypewriterNodeProps) {
  const prefersReducedMotion = useReducedMotion();

  const totalLength = useMemo(() => getNodeLength(content), [contentKey]);
  const shouldSkip = skipRequested || Boolean(prefersReducedMotion);
  const [visibleCount, setVisibleCount] = useState(() => (shouldSkip ? totalLength : 0));

  useEffect(() => {
    if (shouldSkip) {
      setVisibleCount(totalLength);
      onTypingStateChange?.(false);
    }
  }, [shouldSkip, totalLength, onTypingStateChange]);

  useEffect(() => {
    if (shouldSkip) {
      setVisibleCount(totalLength);
      onTypingStateChange?.(false);
      return;
    }

    setVisibleCount(0);
    onTypingStateChange?.(totalLength > 0);
    if (totalLength === 0) return;

    const charsPerSecond = 175;
    let rafId = 0;
    let startTime: number | null = null;
    let lastCount = 0;
    let lastSoundBucket = 0;

    const tick = (now: number) => {
      if (startTime === null) startTime = now;
      const elapsedSec = (now - startTime) / 1000;
      const nextCount = Math.min(totalLength, Math.floor(elapsedSec * charsPerSecond));

      if (nextCount > lastCount) {
        lastCount = nextCount;
        setVisibleCount(nextCount);
        const soundBucket = Math.floor(nextCount / 16);
        if (soundBucket > lastSoundBucket && nextCount < totalLength) {
          lastSoundBucket = soundBucket;
          soundManager.playTyping();
        }
      }

      if (nextCount >= totalLength) {
        setVisibleCount(totalLength);
        onTypingStateChange?.(false);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    let delayTimer: ReturnType<typeof setTimeout> | null = null;
    if (typingDelayMs > 0) {
      delayTimer = setTimeout(() => {
        rafId = requestAnimationFrame(tick);
      }, typingDelayMs);
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      if (delayTimer !== null) clearTimeout(delayTimer);
      cancelAnimationFrame(rafId);
    };
  }, [contentKey, totalLength, shouldSkip, typingDelayMs, onTypingStateChange]);

  const renderProgressive = (node: React.ReactNode, counter: { val: number }): React.ReactNode => {
    if (counter.val >= visibleCount) {
      if (typeof node === 'string' || typeof node === 'number') {
        const text = String(node);
        counter.val += text.length;
        return <span className="opacity-0">{text}</span>;
      }
      if (Array.isArray(node)) {
        return node.map((n, i) => (
          <React.Fragment key={i}>{renderProgressive(n, counter)}</React.Fragment>
        ));
      }
      if (React.isValidElement<{ children?: React.ReactNode; className?: string }>(node)) {
        if (node.props && node.props.children) {
          if (node.type === React.Fragment) {
            return <React.Fragment>{renderProgressive(node.props.children, counter)}</React.Fragment>;
          }
          return React.cloneElement(node, {
            ...node.props,
            className: `${node.props.className || ''} opacity-0 pointer-events-none`.trim(),
            children: renderProgressive(node.props.children, counter),
          });
        }
        counter.val += 1;
        return <span className="opacity-0 pointer-events-none">{node}</span>;
      }
      return null;
    }

    if (typeof node === 'string' || typeof node === 'number') {
      const text = String(node);
      if (counter.val + text.length <= visibleCount) {
        counter.val += text.length;
        return text;
      }
      const diff = visibleCount - counter.val;
      counter.val += text.length;
      return (
        <>
          {text.slice(0, diff)}
          <span className="opacity-0">{text.slice(diff)}</span>
        </>
      );
    }

    if (Array.isArray(node)) {
      return node.map((n, i) => (
        <React.Fragment key={i}>{renderProgressive(n, counter)}</React.Fragment>
      ));
    }

    if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
      if (node.props && node.props.children) {
        return React.cloneElement(node, {
          ...node.props,
          children: renderProgressive(node.props.children, counter),
        });
      }
      counter.val += 1;
      return node;
    }

    return node;
  };

  const counter = { val: 0 };
  return <span className="inline">{renderProgressive(content, counter)}</span>;
}
