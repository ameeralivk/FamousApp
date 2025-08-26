import React, { createContext, useState } from "react";
import { Alert } from "react-native";

// Create context
export const CartContext = createContext({
  cartItems: [],
  totalAmount: 0,
  addToCart: () => {},
  removeFromCart: () => {},
  clearCart: () => {},
});

// Provider component
export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState([]);

  const totalAmount = cartItems.reduce((acc, item) => acc + item.amount, 0);

  // Add to cart
  const addToCart = (currentCartItem, qty) => {
    if (!qty || isNaN(qty) || qty <= 0) {
      Alert.alert("Error", "Please enter a valid quantity");
      return;
    }

    const amount = qty * Number(currentCartItem.SPrice);
    const existingIndex = cartItems.findIndex((i) => i.Code === currentCartItem.Code);

    let newCart = [...cartItems];
    if (existingIndex !== -1) {
      newCart[existingIndex].qty += qty;
      newCart[existingIndex].amount += amount;
    } else {
      newCart.push({ ...currentCartItem, qty, amount });
    }

    setCartItems(newCart);
    Alert.alert("Success", "Product added to cart! 🛒");
  };

  // Remove from cart
  const removeFromCart = (code) => {
    Alert.alert(
      "Remove Item",
      "Are you sure you want to remove this item from cart?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            setCartItems(cartItems.filter((item) => item.Code !== code));
          },
        },
      ]
    );
  };

  // Clear cart
  const clearCart = () => {
    if (cartItems.length === 0) {
      Alert.alert("Info", "Cart is already empty!");
      return;
    }

    Alert.alert(
      "Clear Cart",
      "Are you sure you want to remove all items from cart?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear All",
          style: "destructive",
          onPress: () => {
            setCartItems([]);
            Alert.alert("Success", "Cart cleared! 🗑️");
          },
        },
      ]
    );
  };

  return (
    <CartContext.Provider
      value={{ cartItems, totalAmount, addToCart, removeFromCart, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
};
