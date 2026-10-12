import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View, TextInput, Button } from "react-native";
import { useState } from "react";

function getRandomNumber() {
  return Math.floor(Math.random() * 100) + 1;
}

export default function App() {
  const [guess, setGuess] = useState("");
  const [randomNumber, setRandomNumber] = useState(getRandomNumber());
  const [gameState, setGameState] = useState(null);

  function checkGuess() {
    const number = Number(guess.trim());

    console.log("number", number);
    console.log("randomNumber", randomNumber);

    if (number == randomNumber) {
      setGameState("won");
    } else if (number > randomNumber) {
      setGameState("higher");
    } else {
      setGameState("lower");
    }
  }

  function renderGameState() {
    if (gameState == "won") {
      return <Text>Grattis, du gissade rätt!</Text>;
    } else if (gameState == "higher") {
      return <Text>Nej, lägre</Text>;
    } else if (gameState == "lower") {
      return <Text>Nej, högre</Text>;
    }
  }

  return (
    <View style={styles.container}>
      <Text>Gissa numret!</Text>

      {renderGameState()}

      {/* {gameState == "higher" ? (
        <Text>Nej, lägre</Text>
      ) : (
        <Text>Nej, högre</Text>
      )} */}

      <TextInput
        placeholder="Your guess"
        placeholderTextColor="#787878"
        keyboardType="number-pad"
        returnKeyType="done"
        value={guess}
        onChangeText={setGuess}
        onSubmitEditing={checkGuess}
      />

      <Button title="Gissa" onPress={checkGuess} />

      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
});
