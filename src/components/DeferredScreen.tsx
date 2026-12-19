import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

export function DeferredScreen({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Schedule heavy screen mount when the JS thread is idle after tab press
    if (typeof requestIdleCallback === 'function') {
      const handle = requestIdleCallback(
        () => {
          setIsReady(true);
        },
        { timeout: 150 } // Guarantee mount within 150ms even if thread stays busy
      );

      return () => cancelIdleCallback(handle);
    } else {
      const timer = setTimeout(() => setIsReady(true), 0);
      return () => clearTimeout(timer);
    }
  }, []);

  if (!isReady) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-neutral-950">
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return <>{children}</>;
}
