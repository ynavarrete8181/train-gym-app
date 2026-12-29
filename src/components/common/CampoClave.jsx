import { useState } from "react";
import { TextInput } from "react-native-paper";
import AppInput from "./AppInput";

/** Campo de contraseña con el ojo para revisar lo escrito (equivale al CampoClave de la web). */
export default function CampoClave(props) {
  const [visible, setVisible] = useState(false);

  return (
    <AppInput
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      right={
        <TextInput.Icon
          icon={visible ? "eye-off-outline" : "eye-outline"}
          accessibilityLabel={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          forceTextInputFocus={false}
          onPress={() => setVisible((actual) => !actual)}
        />
      }
      {...props}
    />
  );
}
