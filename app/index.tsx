import React, { useState, useEffect, useContext, memo } from "react";
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  TextInput,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  SafeAreaView,
  Dimensions,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as XLSX from "xlsx";
import { CartContext } from "./CartContext";
import Icon from "react-native-vector-icons/FontAwesome";

const { width } = Dimensions.get("window");
const JSON_FILE_PATH = FileSystem.documentDirectory + "excel_data.json";

// Memoized row component is here and thea
const Row = memo(({ item, onOpenShortcutModal, onOpenCartModal }) => {
  const [showPurchasePrice, setShowPurchasePrice] = useState(false);

  return (
    <View style={styles.rowContainer}>
      <View style={styles.rowHeader}>
        <Text style={styles.itemCode}>{item.Code}</Text>
        <Text style={styles.itemName}>{item.ItemName}</Text>
      </View>

      <View style={styles.rowDetails}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Unit:</Text>
          <Text style={styles.detailValue}>{item.Unit}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Purchase Price:</Text>
          <View style={styles.priceContainer}>
            <Text style={styles.priceValue}>
              {showPurchasePrice ? `₹${item.PPrice}` : "••••"}
            </Text>
            <TouchableOpacity
              onPress={() => setShowPurchasePrice(!showPurchasePrice)}
              style={styles.eyeButton}
            >
              <Icon
                name={showPurchasePrice ? "eye" : "eye-slash"}
                size={18}
                color="#4A90E2"
              />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Selling Price:</Text>
          <Text style={styles.priceValue}>₹{item.SPrice}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Shortcut:</Text>
          <Text style={styles.shortcutValue}>{item.shortcutKey || "Not set"}</Text>
        </View>
      </View>

      <View style={styles.buttonContainer}>
        <TouchableOpacity
          style={styles.shortcutButton}
          onPress={() => onOpenShortcutModal(item.Code)}
        >
          <Text style={styles.buttonText}>⚡ Shortcut</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.cartButton}
          onPress={() => onOpenCartModal(item)}
        >
          <Text style={styles.buttonText}>🛒 Add to Cart</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

// Memoized Cart Item component
const CartItem = memo(({ item, onRemove }) => (
  <View style={styles.cartItemContainer}>
    <View style={styles.cartItemInfo}>
      <Text style={styles.cartItemName}>{item.ItemName}</Text>
      <Text style={styles.cartItemDetails}>
        {item.qty} x ₹{item.SPrice} = ₹{item.amount.toFixed(2)}
      </Text>
    </View>
    <TouchableOpacity style={styles.removeButton} onPress={() => onRemove(item.Code)}>
      <Text style={styles.removeButtonText}>✕</Text>
    </TouchableOpacity>
  </View>
));

export default function App() {
  const { cartItems, addToCart, removeFromCart, clearCart, totalAmount } = useContext(CartContext);

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [search, setSearch] = useState("");

  // Shortcut modal state
  const [shortcutModalVisible, setShortcutModalVisible] = useState(false);
  const [currentCode, setCurrentCode] = useState("");
  const [shortcutInput, setShortcutInput] = useState("");

  // Cart modal state
  const [cartModalVisible, setCartModalVisible] = useState(false);
  const [currentCartItem, setCurrentCartItem] = useState(null);
  const [cartQty, setCartQty] = useState("1");

  // Load saved data
  useEffect(() => {
    const loadSavedData = async () => {
      const fileInfo = await FileSystem.getInfoAsync(JSON_FILE_PATH);
      if (fileInfo.exists) {
        const savedData = await FileSystem.readAsStringAsync(JSON_FILE_PATH);
        setData(JSON.parse(savedData));
        setCompleted(true);
      }
    };
    loadSavedData();
  }, []);

  const pickFile = async () => {
    try {
      setData([]);
      setLoading(true);
      setProgress(0);
      setCompleted(false);

      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/vnd.ms-excel",
        ],
      });

      if (result.type === "cancel") {
        setLoading(false);
        return;
      }

      const file = result.assets[0];

      const b64 = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      for (let i = 0; i <= 100; i += 10) {
        setProgress(i);
        await new Promise((resolve) => setTimeout(resolve, 20));
      }

      const workbook = XLSX.read(b64, { type: "base64" });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];

      const jsonData = XLSX.utils.sheet_to_json(sheet, { defval: "" });

      const formattedData = jsonData.map((item) => ({
        Code: item["F H"] || "",
        ItemName: item["__EMPTY"] || "",
        Unit: item["__EMPTY_1"] || "",
        PPrice: item["__EMPTY_2"] || "",
        SPrice: item["__EMPTY_3"] || "",
        shortcutKey: item["shortcutKey"] || "",
      }));

      setData(formattedData);
      setCompleted(true);

      await FileSystem.writeAsStringAsync(JSON_FILE_PATH, JSON.stringify(formattedData));
      Alert.alert("Success", "Excel data loaded successfully! 🎉");
    } catch (error) {
      console.error("Error reading Excel file:", error);
      Alert.alert("Error", "Failed to read Excel file");
    } finally {
      setLoading(false);
    }
  };

  const openShortcutModal = (code) => {
    setCurrentCode(code);
    setShortcutInput("");
    setShortcutModalVisible(true);
  };

  const saveShortcut = async () => {
    const newData = data.map((item) =>
      item.Code === currentCode ? { ...item, shortcutKey: shortcutInput } : item
    );
    setData(newData);
    setShortcutModalVisible(false);
    await FileSystem.writeAsStringAsync(JSON_FILE_PATH, JSON.stringify(newData));
    Alert.alert("Success", "Shortcut saved! ⚡");
  };

  const openCartModal = (item) => {
    setCurrentCartItem(item);
    setCartQty("1");
    setCartModalVisible(true);
  };

  const handleAddToCart = () => {
    if (!cartQty || isNaN(Number(cartQty)) || Number(cartQty) <= 0) {
      Alert.alert("Error", "Please enter a valid quantity");
      return;
    }
    addToCart(currentCartItem, Number(cartQty));
    setCartModalVisible(false);
  };

  const filteredData = data.filter(
    (item) =>
      item.ItemName.toLowerCase().includes(search.toLowerCase()) ||
      (item.shortcutKey && item.shortcutKey.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Upload Section */}
      <View style={styles.uploadSection}>
        <TouchableOpacity style={styles.uploadButton} onPress={pickFile}>
          <Text style={styles.uploadButtonText}>📁 Upload Excel File</Text>
        </TouchableOpacity>
      </View>

      {/* Search Section */}
      <View style={styles.searchSection}>
        <TextInput
          style={styles.searchInput}
          placeholder="🔍 Search by name or shortcut..."
          value={search}
          onChangeText={setSearch}
          placeholderTextColor="#999"
        />
      </View>

      {/* Loading State */}
      {loading && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#4A90E2" />
          <Text style={styles.loadingText}>Loading... {progress}%</Text>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        </View>
      )}

      {/* Items List */}
      {filteredData.length > 0 && (
        <View style={styles.listContainer}>
          <Text style={styles.sectionTitle}>📦 Items ({filteredData.length})</Text>
          <FlatList
            data={filteredData}
            keyExtractor={(item, index) => index.toString()}
            renderItem={({ item }) => (
              <Row
                item={item}
                onOpenShortcutModal={openShortcutModal}
                onOpenCartModal={openCartModal}
              />
            )}
            initialNumToRender={20}
            maxToRenderPerBatch={20}
            windowSize={10}
            removeClippedSubviews={true}
            showsVerticalScrollIndicator={false}
          />
        </View>
      )}

      {/* Cart Section */}
      <View style={styles.totalSection}>
        <Text style={styles.totalText}>Total: ₹{totalAmount.toFixed(2)}</Text>
      </View>

      {/* Shortcut Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={shortcutModalVisible}
        onRequestClose={() => setShortcutModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>⚡ Add Shortcut Key</Text>
            <Text style={styles.modalSubtitle}>Create a quick access key for this item</Text>
            <TextInput
              style={styles.modalInput}
              value={shortcutInput}
              onChangeText={setShortcutInput}
              placeholder="Enter shortcut (e.g., A1, FAST, etc.)"
              placeholderTextColor="#999"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                onPress={() => setShortcutModalVisible(false)}
                style={[styles.modalButton, styles.cancelButton]}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={saveShortcut} style={[styles.modalButton, styles.saveButton]}>
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Cart Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={cartModalVisible}
        onRequestClose={() => setCartModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>🛒 Add to Cart</Text>
            <Text style={styles.modalSubtitle}>{currentCartItem?.ItemName}</Text>
            <Text style={styles.priceInfo}>
              Price: ₹{currentCartItem?.SPrice} per {currentCartItem?.Unit}
            </Text>

            <Text style={styles.inputLabel}>Quantity:</Text>
            <TextInput
              style={styles.modalInput}
              value={cartQty}
              onChangeText={setCartQty}
              keyboardType="numeric"
              placeholder="Enter quantity"
              placeholderTextColor="#999"
            />

            {cartQty && !isNaN(Number(cartQty)) && Number(cartQty) > 0 && (
              <Text style={styles.totalPreview}>
                Total: ₹{(Number(cartQty) * Number(currentCartItem?.SPrice || 0)).toFixed(2)}
              </Text>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                onPress={() => setCartModalVisible(false)}
                style={[styles.modalButton, styles.cancelButton]}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAddToCart} style={[styles.modalButton, styles.addButton]}>
                <Text style={styles.addButtonText}>Add to Cart</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  // Header Styles
  header: {
    backgroundColor: '#4A90E2',
    padding: 20,
    paddingTop: 10,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    marginTop: 5,
  },
  // Upload Section
  uploadSection: {
    padding: 20,
    alignItems: 'center',
  },
  uploadButton: {
    backgroundColor: '#28A745',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  uploadButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  // Search Section
  searchSection: {
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  searchInput: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 15,
    fontSize: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  // Loading Styles
  loadingContainer: {
    alignItems: 'center',
    padding: 30,
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: '#4A90E2',
    fontWeight: '500',
  },
  progressBar: {
    width: width - 80,
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    marginTop: 15,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#4A90E2',
    borderRadius: 3,
  },
  // Success State
  successContainer: {
    margin: 20,
    padding: 15,
    backgroundColor: '#D4EDDA',
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#28A745',
  },
  successText: {
    color: '#155724',
    fontSize: 14,
    fontWeight: '500',
  },
  // List Container
  listContainer: {
    flex: 1,
    paddingHorizontal: 20,
    marginBottom: 45,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
    marginTop: 10,
  },
  // Row Styles
  rowContainer: {
    backgroundColor: 'white',
    borderRadius: 15,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  rowHeader: {
    marginBottom: 15,
  },
  itemCode: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  itemName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginTop: 5,
  },
  rowDetails: {
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  detailLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priceValue: {
    fontSize: 14,
    color: '#28A745',
    fontWeight: '600',
    marginRight: 8,
  },
  eyeButton: {
    padding: 4,
  },
  shortcutValue: {
    fontSize: 14,
    color: '#4A90E2',
    fontWeight: '500',
    fontStyle: 'italic',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  shortcutButton: {
    flex: 1,
    backgroundColor: '#FF6B35',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  cartButton: {
    flex: 1,
    backgroundColor: '#4A90E2',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  // Cart Styles
  cartSection: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    paddingHorizontal: 20,
    maxHeight: 300,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  cartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  cartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  clearCartButton: {
    backgroundColor: '#DC3545',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 8,
  },
  clearCartText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  cartScrollView: {
    maxHeight: 150,
  },
  cartItemContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    backgroundColor: '#F8F9FA',
    borderRadius: 10,
    marginBottom: 8,
  },
  cartItemInfo: {
    flex: 1,
  },
  cartItemName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  cartItemDetails: {
    fontSize: 14,
    color: '#666',
    marginTop: 3,
  },
  removeButton: {
    backgroundColor: '#DC3545',
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 10,
  },
  removeButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  totalSection: {
    borderTopWidth: 2,
    borderTopColor: '#E0E0E0',
    paddingTop: 15,
    paddingBottom: 10,
    alignItems: 'center',
  },
  totalText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#28A745',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    width: width - 40,
    backgroundColor: 'white',
    padding: 25,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    marginBottom: 5,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
  },
  priceInfo: {
    fontSize: 14,
    color: '#28A745',
    textAlign: 'center',
    marginBottom: 15,
    fontWeight: '500',
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 8,
  },
  modalInput: {
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    padding: 15,
    fontSize: 16,
    backgroundColor: '#F8F9FA',
  },
  totalPreview: {
    fontSize: 16,
    color: '#4A90E2',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 10,
    padding: 10,
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 25,
    gap: 15,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#6C757D',
  },
  cancelButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#28A745',
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  addButton: {
    backgroundColor: '#4A90E2',
  },
  addButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});