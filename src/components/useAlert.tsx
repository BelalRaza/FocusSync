// useAlert hook - Easy-to-use alert system

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import CustomAlert, { AlertType, AlertButton } from './CustomAlert';

interface AlertConfig {
  title: string;
  message?: string;
  type?: AlertType;
  buttons?: AlertButton[];
}

interface AlertContextValue {
  show: (config: AlertConfig) => void;
  confirm: (title: string, message: string, onConfirm: () => void) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message: string, onConfirm: () => void) => void;
}

const AlertContext = createContext<AlertContextValue | undefined>(undefined);

interface AlertProviderProps {
  children: ReactNode;
}

export function AlertProvider({ children }: AlertProviderProps) {
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<AlertConfig>({
    title: '',
    message: '',
    type: 'info',
    buttons: [],
  });

  const show = useCallback((alertConfig: AlertConfig) => {
    setConfig(alertConfig);
    setVisible(true);
  }, []);

  const confirm = useCallback(
    (title: string, message: string, onConfirm: () => void) => {
      show({
        title,
        message,
        type: 'warning',
        buttons: [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Confirm', style: 'destructive', onPress: onConfirm },
        ],
      });
    },
    [show]
  );

  const success = useCallback(
    (title: string, message?: string) => {
      show({
        title,
        message,
        type: 'success',
        buttons: [{ text: 'OK', style: 'default' }],
      });
    },
    [show]
  );

  const error = useCallback(
    (title: string, message?: string) => {
      show({
        title,
        message,
        type: 'error',
        buttons: [{ text: 'OK', style: 'default' }],
      });
    },
    [show]
  );

  const warning = useCallback(
    (title: string, message: string, onConfirm: () => void) => {
      show({
        title,
        message,
        type: 'warning',
        buttons: [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Continue', style: 'destructive', onPress: onConfirm },
        ],
      });
    },
    [show]
  );

  const handleClose = useCallback(() => {
    setVisible(false);
  }, []);

  return (
    <AlertContext.Provider value={{ show, confirm, success, error, warning }}>
      {children}
      <CustomAlert
        visible={visible}
        title={config.title}
        message={config.message}
        type={config.type}
        buttons={config.buttons}
        onClose={handleClose}
      />
    </AlertContext.Provider>
  );
}

export function useAlert(): AlertContextValue {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useAlert must be used within an AlertProvider');
  }
  return context;
}
