"""Comprehensive grocery catalog, word-boundary matcher, and shelf-life lookup table."""
import re
from datetime import date, datetime, time, timedelta
from typing import Optional, Tuple

from django.conf import settings
from django.utils import timezone

# (keyword, normalized_name, category, default_days_fridge, storage_location, default_weight_kg, unit)
SHELF_LIFE_TABLE = [
    # --- Dairy & Eggs ---
    ("whole milk", "Whole Milk", "dairy", 6, "fridge", 1.0, "liters"),
    ("skim milk", "Skim Milk", "dairy", 6, "fridge", 1.0, "liters"),
    ("almond milk", "Almond Milk", "dairy", 10, "fridge", 1.0, "liters"),
    ("oat milk", "Oat Milk", "dairy", 10, "fridge", 1.0, "liters"),
    ("soy milk", "Soy Milk", "dairy", 10, "fridge", 1.0, "liters"),
    ("buttermilk", "Buttermilk", "dairy", 7, "fridge", 0.5, "packs"),
    ("milk", "Fresh Milk", "dairy", 5, "fridge", 1.0, "liters"),
    ("mlk", "Fresh Milk", "dairy", 5, "fridge", 1.0, "liters"),
    ("greek yogurt", "Greek Yogurt", "dairy", 10, "fridge", 0.5, "packs"),
    ("yogurt", "Fresh Curd / Yogurt", "dairy", 7, "fridge", 0.5, "packs"),
    ("yoghurt", "Fresh Curd / Yogurt", "dairy", 7, "fridge", 0.5, "packs"),
    ("curd", "Fresh Curd / Yogurt", "dairy", 7, "fridge", 0.5, "packs"),
    ("dahi", "Fresh Curd / Dahi", "dairy", 7, "fridge", 0.5, "packs"),
    ("lassi", "Lassi", "dairy", 5, "fridge", 0.5, "bottles"),
    ("kefir", "Kefir", "dairy", 10, "fridge", 0.5, "bottles"),
    ("cottage cheese", "Paneer / Cottage Cheese", "dairy", 5, "fridge", 0.25, "packs"),
    ("paneer", "Paneer (Cottage Cheese)", "dairy", 5, "fridge", 0.25, "packs"),
    ("tofu", "Tofu", "dairy", 6, "fridge", 0.25, "packs"),
    ("cream cheese", "Cream Cheese", "dairy", 14, "fridge", 0.25, "packs"),
    ("sour cream", "Sour Cream", "dairy", 14, "fridge", 0.25, "packs"),
    ("whipping cream", "Whipping Cream", "dairy", 7, "fridge", 0.25, "packs"),
    ("heavy cream", "Heavy Cream", "dairy", 7, "fridge", 0.25, "packs"),
    ("cream", "Fresh Cream", "dairy", 7, "fridge", 0.25, "packs"),
    ("mozzarella", "Mozzarella Cheese", "dairy", 14, "fridge", 0.25, "packs"),
    ("cheddar", "Cheddar Cheese", "dairy", 28, "fridge", 0.25, "packs"),
    ("parmesan", "Parmesan Cheese", "dairy", 45, "fridge", 0.2, "packs"),
    ("cheese", "Cheese", "dairy", 21, "fridge", 0.25, "packs"),
    ("peanut butter", "Peanut Butter", "packaged", 120, "pantry", 0.4, "jars"),
    ("almond butter", "Almond Butter", "packaged", 90, "pantry", 0.35, "jars"),
    ("butter", "Butter", "dairy", 30, "fridge", 0.25, "packs"),
    ("margarine", "Margarine", "dairy", 45, "fridge", 0.25, "packs"),
    ("ghee", "Ghee", "packaged", 180, "pantry", 0.5, "jars"),
    ("eggs", "Eggs", "dairy", 21, "fridge", 0.4, "trays"),
    ("egg", "Eggs", "dairy", 21, "fridge", 0.4, "trays"),

    # --- Bakery & Grains ---
    ("sandwich bread", "Sandwich Bread", "bakery", 5, "pantry", 0.4, "loaves"),
    ("sourdough", "Sourdough Bread", "bakery", 4, "pantry", 0.5, "loaves"),
    ("baguette", "Baguette", "bakery", 2, "pantry", 0.3, "loaves"),
    ("bread", "Bread", "bakery", 4, "pantry", 0.4, "loaves"),
    ("bagel", "Bagels", "bakery", 4, "pantry", 0.35, "packs"),
    ("croissant", "Croissants", "bakery", 2, "pantry", 0.25, "boxes"),
    ("pastry", "Bakery Pastries", "bakery", 2, "fridge", 0.35, "boxes"),
    ("muffin", "Muffins", "bakery", 3, "pantry", 0.3, "packs"),
    ("bun", "Bakery Buns", "bakery", 3, "pantry", 0.3, "packs"),
    ("tortilla", "Tortillas", "bakery", 14, "pantry", 0.35, "packs"),
    ("pita", "Pita Bread", "bakery", 5, "pantry", 0.3, "packs"),
    ("naan", "Naan", "bakery", 4, "pantry", 0.3, "packs"),
    ("roti", "Roti / Chapati", "bakery", 3, "fridge", 0.3, "packs"),
    ("chapati", "Chapati", "bakery", 3, "fridge", 0.3, "packs"),
    ("paratha", "Paratha", "bakery", 4, "fridge", 0.4, "packs"),
    ("cake", "Cake", "bakery", 3, "fridge", 0.5, "boxes"),
    ("cookie", "Cookies", "packaged", 30, "pantry", 0.25, "packs"),
    ("biscuit", "Biscuits", "packaged", 60, "pantry", 0.2, "packs"),
    ("rusk", "Rusk", "packaged", 45, "pantry", 0.25, "packs"),
    ("pancake", "Pancake Mix", "packaged", 90, "pantry", 0.4, "packs"),
    ("waffle", "Waffles", "packaged", 14, "freezer", 0.3, "boxes"),
    ("granola bar", "Granola Bars", "packaged", 120, "pantry", 0.2, "boxes"),
    ("granola", "Granola", "packaged", 90, "pantry", 0.4, "packs"),
    ("muesli", "Muesli", "packaged", 120, "pantry", 0.4, "packs"),
    ("cornflakes", "Cornflakes", "packaged", 150, "pantry", 0.4, "boxes"),
    ("cereal", "Breakfast Cereal", "packaged", 150, "pantry", 0.4, "boxes"),
    ("oatmeal", "Oatmeal", "packaged", 180, "pantry", 0.5, "packs"),
    ("oats", "Oats", "packaged", 180, "pantry", 0.5, "packs"),
    ("basmati", "Basmati Rice", "packaged", 180, "pantry", 1.0, "kg"),
    ("brown rice", "Brown Rice", "packaged", 120, "pantry", 1.0, "kg"),
    ("rice", "Rice", "packaged", 180, "pantry", 1.0, "kg"),
    ("spaghetti", "Spaghetti", "packaged", 180, "pantry", 0.5, "packs"),
    ("macaroni", "Macaroni", "packaged", 180, "pantry", 0.5, "packs"),
    ("pasta", "Pasta", "packaged", 180, "pantry", 0.5, "packs"),
    ("noodles", "Noodles", "packaged", 150, "pantry", 0.4, "packs"),
    ("ramen", "Ramen Noodles", "packaged", 150, "pantry", 0.3, "packs"),
    ("vermicelli", "Vermicelli / Seviyan", "packaged", 180, "pantry", 0.4, "packs"),
    ("quinoa", "Quinoa", "packaged", 180, "pantry", 0.5, "packs"),
    ("couscous", "Couscous", "packaged", 180, "pantry", 0.5, "packs"),
    ("flour", "Flour", "packaged", 180, "pantry", 1.0, "kg"),
    ("atta", "Wheat Flour (Atta)", "packaged", 120, "pantry", 1.0, "kg"),
    ("maida", "All-Purpose Flour (Maida)", "packaged", 150, "pantry", 1.0, "kg"),
    ("semolina", "Semolina / Rava", "packaged", 120, "pantry", 0.5, "kg"),
    ("rava", "Semolina / Rava", "packaged", 120, "pantry", 0.5, "kg"),
    ("sooji", "Sooji / Semolina", "packaged", 120, "pantry", 0.5, "kg"),
    ("poha", "Poha (Flattened Rice)", "packaged", 120, "pantry", 0.5, "kg"),

    # --- Fresh Vegetables & Herbs ---
    ("spinach", "Spinach / Palak", "produce", 3, "fridge", 0.3, "bunches"),
    ("palak", "Spinach / Palak", "produce", 3, "fridge", 0.3, "bunches"),
    ("kale", "Kale", "produce", 5, "fridge", 0.25, "bunches"),
    ("lettuce", "Lettuce", "produce", 5, "fridge", 0.3, "heads"),
    ("cabbage", "Cabbage", "produce", 10, "fridge", 0.7, "heads"),
    ("cauliflower", "Cauliflower", "produce", 7, "fridge", 0.6, "heads"),
    ("broccoli", "Broccoli", "produce", 5, "fridge", 0.4, "heads"),
    ("carrot", "Carrots", "produce", 14, "fridge", 0.5, "kg"),
    ("sweet potato", "Sweet Potatoes", "produce", 14, "pantry", 0.5, "kg"),
    ("potato", "Potatoes", "produce", 21, "pantry", 1.0, "kg"),
    ("green onion", "Green Onions", "produce", 5, "fridge", 0.15, "bunches"),
    ("onion", "Onions", "produce", 25, "pantry", 1.0, "kg"),
    ("shallot", "Shallots", "produce", 21, "pantry", 0.25, "kg"),
    ("garlic", "Garlic", "produce", 30, "pantry", 0.2, "kg"),
    ("ginger", "Ginger", "produce", 14, "fridge", 0.2, "kg"),
    ("tomato", "Tomatoes", "produce", 6, "fridge", 0.5, "kg"),
    ("cucumber", "Cucumber", "produce", 6, "fridge", 0.4, "kg"),
    ("zucchini", "Zucchini", "produce", 5, "fridge", 0.35, "kg"),
    ("eggplant", "Eggplant / Brinjal", "produce", 5, "fridge", 0.4, "kg"),
    ("brinjal", "Brinjal / Eggplant", "produce", 5, "fridge", 0.4, "kg"),
    ("okra", "Okra / Bhindi", "produce", 4, "fridge", 0.35, "kg"),
    ("bhindi", "Okra / Bhindi", "produce", 4, "fridge", 0.35, "kg"),
    ("capsicum", "Capsicum / Bell Pepper", "produce", 7, "fridge", 0.35, "kg"),
    ("bell pepper", "Bell Pepper", "produce", 7, "fridge", 0.35, "kg"),
    ("jalapeno", "Jalapeno", "produce", 7, "fridge", 0.2, "packs"),
    ("chili", "Chili Peppers", "produce", 7, "fridge", 0.15, "packs"),
    ("chilli", "Chilli Peppers", "produce", 7, "fridge", 0.15, "packs"),
    ("mushroom", "Mushrooms", "produce", 5, "fridge", 0.25, "packs"),
    ("green beans", "Green Beans", "produce", 5, "fridge", 0.3, "kg"),
    ("peas", "Green Peas", "produce", 5, "fridge", 0.4, "kg"),
    ("sweet corn", "Sweet Corn", "produce", 5, "fridge", 0.4, "packs"),
    ("corn", "Corn", "produce", 5, "fridge", 0.4, "packs"),
    ("beetroot", "Beetroot", "produce", 14, "fridge", 0.5, "kg"),
    ("beet", "Beets", "produce", 14, "fridge", 0.5, "kg"),
    ("radish", "Radish", "produce", 7, "fridge", 0.3, "bunches"),
    ("celery", "Celery", "produce", 10, "fridge", 0.4, "bunches"),
    ("asparagus", "Asparagus", "produce", 4, "fridge", 0.3, "bunches"),
    ("pumpkin", "Pumpkin", "produce", 21, "pantry", 1.0, "kg"),
    ("squash", "Squash", "produce", 14, "pantry", 0.7, "kg"),
    ("coriander", "Fresh Coriander", "produce", 4, "fridge", 0.15, "bunches"),
    ("cilantro", "Fresh Cilantro", "produce", 4, "fridge", 0.15, "bunches"),
    ("mint", "Fresh Mint", "produce", 4, "fridge", 0.1, "bunches"),
    ("parsley", "Fresh Parsley", "produce", 5, "fridge", 0.1, "bunches"),
    ("basil", "Fresh Basil", "produce", 4, "fridge", 0.1, "bunches"),
    ("curry leaves", "Curry Leaves", "produce", 5, "fridge", 0.1, "bunches"),
    ("scallion", "Scallions", "produce", 5, "fridge", 0.15, "bunches"),
    ("leek", "Leeks", "produce", 7, "fridge", 0.3, "bunches"),
    ("avocado", "Avocado", "produce", 4, "pantry", 0.3, "units"),
    ("lemon", "Lemons", "produce", 14, "fridge", 0.25, "kg"),
    ("lime", "Limes", "produce", 14, "fridge", 0.2, "kg"),

    # --- Fresh Fruits ---
    ("apple juice", "Apple Juice", "packaged", 10, "fridge", 1.0, "bottles"),
    ("orange juice", "Orange Juice", "packaged", 7, "fridge", 1.0, "bottles"),
    ("apple", "Apples", "produce", 14, "fridge", 0.8, "kg"),
    ("banana", "Bananas", "produce", 4, "pantry", 0.6, "bunches"),
    ("mango", "Mangoes", "produce", 5, "fridge", 1.0, "kg"),
    ("orange", "Oranges", "produce", 14, "fridge", 0.8, "kg"),
    ("tangerine", "Tangerines", "produce", 10, "fridge", 0.6, "kg"),
    ("mandarin", "Mandarins", "produce", 10, "fridge", 0.6, "kg"),
    ("grapefruit", "Grapefruit", "produce", 14, "fridge", 0.6, "kg"),
    ("grape", "Grapes", "produce", 6, "fridge", 0.5, "kg"),
    ("strawberry", "Strawberries", "produce", 3, "fridge", 0.25, "packs"),
    ("strawberries", "Strawberries", "produce", 3, "fridge", 0.25, "packs"),
    ("blueberry", "Blueberries", "produce", 5, "fridge", 0.2, "packs"),
    ("blueberries", "Blueberries", "produce", 5, "fridge", 0.2, "packs"),
    ("raspberry", "Raspberries", "produce", 3, "fridge", 0.2, "packs"),
    ("raspberries", "Raspberries", "produce", 3, "fridge", 0.2, "packs"),
    ("blackberry", "Blackberries", "produce", 3, "fridge", 0.2, "packs"),
    ("blackberries", "Blackberries", "produce", 3, "fridge", 0.2, "packs"),
    ("watermelon", "Watermelon", "produce", 7, "fridge", 2.0, "units"),
    ("muskmelon", "Muskmelon", "produce", 6, "fridge", 1.0, "units"),
    ("cantaloupe", "Cantaloupe", "produce", 6, "fridge", 1.0, "units"),
    ("papaya", "Papaya", "produce", 5, "fridge", 1.0, "units"),
    ("pineapple", "Pineapple", "produce", 5, "fridge", 1.0, "units"),
    ("pomegranate", "Pomegranate", "produce", 14, "fridge", 0.5, "kg"),
    ("guava", "Guava", "produce", 5, "fridge", 0.5, "kg"),
    ("kiwi", "Kiwi", "produce", 10, "fridge", 0.3, "packs"),
    ("pear", "Pears", "produce", 10, "fridge", 0.6, "kg"),
    ("peach", "Peaches", "produce", 4, "fridge", 0.5, "kg"),
    ("plum", "Plums", "produce", 5, "fridge", 0.4, "kg"),
    ("cherry", "Cherries", "produce", 4, "fridge", 0.3, "packs"),
    ("cherries", "Cherries", "produce", 4, "fridge", 0.3, "packs"),
    ("apricot", "Apricots", "produce", 4, "fridge", 0.4, "kg"),
    ("lychee", "Lychee", "produce", 5, "fridge", 0.5, "kg"),
    ("coconut water", "Coconut Water", "packaged", 10, "fridge", 0.5, "bottles"),
    ("coconut", "Coconut", "produce", 14, "pantry", 0.6, "units"),
    ("berry", "Berries", "produce", 3, "fridge", 0.25, "packs"),
    ("berries", "Berries", "produce", 3, "fridge", 0.25, "packs"),
    ("melon", "Melon", "produce", 6, "fridge", 1.0, "units"),

    # --- Meat, Poultry & Seafood ---
    ("chicken", "Chicken", "prepared_food", 2, "fridge", 0.5, "kg"),
    ("turkey", "Turkey", "prepared_food", 2, "fridge", 0.5, "kg"),
    ("beef", "Beef", "prepared_food", 3, "fridge", 0.5, "kg"),
    ("pork", "Pork", "prepared_food", 3, "fridge", 0.5, "kg"),
    ("lamb", "Lamb", "prepared_food", 3, "fridge", 0.5, "kg"),
    ("mutton", "Mutton", "prepared_food", 3, "fridge", 0.5, "kg"),
    ("bacon", "Bacon", "prepared_food", 7, "fridge", 0.3, "packs"),
    ("sausage", "Sausage", "prepared_food", 5, "fridge", 0.4, "packs"),
    ("steak", "Steak", "prepared_food", 3, "fridge", 0.5, "packs"),
    ("salami", "Salami", "prepared_food", 14, "fridge", 0.2, "packs"),
    ("salmon", "Salmon", "prepared_food", 2, "fridge", 0.4, "packs"),
    ("tuna", "Tuna", "packaged", 180, "pantry", 0.2, "cans"),
    ("shrimp", "Shrimp", "prepared_food", 2, "fridge", 0.4, "packs"),
    ("prawn", "Prawns", "prepared_food", 2, "fridge", 0.4, "packs"),
    ("crab", "Crab", "prepared_food", 2, "fridge", 0.5, "packs"),
    ("fish", "Fish", "prepared_food", 2, "fridge", 0.5, "kg"),

    # --- Pulses, Legumes & Nuts ---
    ("kidney bean", "Kidney Beans / Rajma", "packaged", 180, "pantry", 0.5, "kg"),
    ("black bean", "Black Beans", "packaged", 180, "pantry", 0.5, "packs"),
    ("chickpea", "Chickpeas / Chana", "packaged", 180, "pantry", 0.5, "kg"),
    ("lentil", "Lentils / Dal", "packaged", 180, "pantry", 0.5, "kg"),
    ("dal", "Dal / Lentils", "packaged", 180, "pantry", 0.5, "kg"),
    ("chana", "Chana / Chickpeas", "packaged", 180, "pantry", 0.5, "kg"),
    ("rajma", "Rajma / Kidney Beans", "packaged", 180, "pantry", 0.5, "kg"),
    ("moong", "Moong Dal", "packaged", 180, "pantry", 0.5, "kg"),
    ("toor", "Toor Dal", "packaged", 180, "pantry", 0.5, "kg"),
    ("urad", "Urad Dal", "packaged", 180, "pantry", 0.5, "kg"),
    ("almond", "Almonds", "packaged", 180, "pantry", 0.25, "packs"),
    ("cashew", "Cashews", "packaged", 180, "pantry", 0.25, "packs"),
    ("walnut", "Walnuts", "packaged", 120, "pantry", 0.25, "packs"),
    ("peanut", "Peanuts", "packaged", 120, "pantry", 0.3, "packs"),
    ("pistachio", "Pistachios", "packaged", 150, "pantry", 0.25, "packs"),
    ("pecan", "Pecans", "packaged", 120, "pantry", 0.25, "packs"),
    ("chia", "Chia Seeds", "packaged", 180, "pantry", 0.25, "packs"),
    ("flax", "Flax Seeds", "packaged", 180, "pantry", 0.25, "packs"),

    # --- Beverages ---
    ("ground coffee", "Ground Coffee", "packaged", 120, "pantry", 0.35, "packs"),
    ("coffee", "Coffee", "packaged", 120, "pantry", 0.35, "packs"),
    ("espresso", "Espresso Coffee", "packaged", 120, "pantry", 0.25, "packs"),
    ("green tea", "Green Tea", "packaged", 180, "pantry", 0.15, "boxes"),
    ("tea", "Tea", "packaged", 180, "pantry", 0.25, "boxes"),
    ("matcha", "Matcha", "packaged", 120, "pantry", 0.1, "packs"),
    ("cocoa", "Cocoa Powder", "packaged", 180, "pantry", 0.25, "packs"),
    ("juice", "Fruit Juice", "packaged", 7, "fridge", 1.0, "bottles"),
    ("kombucha", "Kombucha", "packaged", 21, "fridge", 0.5, "bottles"),
    ("smoothie", "Smoothie", "packaged", 5, "fridge", 0.5, "bottles"),
    ("sparkling water", "Sparkling Water", "packaged", 180, "pantry", 1.0, "bottles"),
    ("mineral water", "Mineral Water", "packaged", 180, "pantry", 1.0, "bottles"),
    ("soda", "Soda", "packaged", 180, "pantry", 0.5, "bottles"),

    # --- Condiments, Oils, Spreads & Spices ---
    ("olive oil", "Olive Oil", "packaged", 180, "pantry", 0.5, "bottles"),
    ("coconut oil", "Coconut Oil", "packaged", 180, "pantry", 0.5, "bottles"),
    ("sunflower oil", "Sunflower Oil", "packaged", 180, "pantry", 1.0, "liters"),
    ("mustard oil", "Mustard Oil", "packaged", 180, "pantry", 1.0, "liters"),
    ("cooking oil", "Cooking Oil", "packaged", 180, "pantry", 1.0, "liters"),
    ("soy sauce", "Soy Sauce", "packaged", 180, "pantry", 0.3, "bottles"),
    ("tomato sauce", "Tomato Sauce", "packaged", 90, "fridge", 0.4, "jars"),
    ("ketchup", "Ketchup", "packaged", 120, "fridge", 0.4, "bottles"),
    ("mayonnaise", "Mayonnaise", "packaged", 60, "fridge", 0.3, "jars"),
    ("mayo", "Mayonnaise", "packaged", 60, "fridge", 0.3, "jars"),
    ("mustard", "Mustard", "packaged", 120, "fridge", 0.25, "jars"),
    ("vinegar", "Vinegar", "packaged", 365, "pantry", 0.5, "bottles"),
    ("hot sauce", "Hot Sauce", "packaged", 180, "pantry", 0.2, "bottles"),
    ("salsa", "Salsa", "packaged", 10, "fridge", 0.35, "jars"),
    ("chutney", "Chutney", "prepared_food", 4, "fridge", 0.25, "jars"),
    ("pickle", "Pickles", "packaged", 180, "fridge", 0.35, "jars"),
    ("honey", "Honey", "packaged", 365, "pantry", 0.35, "jars"),
    ("maple syrup", "Maple Syrup", "packaged", 180, "fridge", 0.35, "bottles"),
    ("marmalade", "Marmalade", "packaged", 120, "fridge", 0.3, "jars"),
    ("jam", "Jam", "packaged", 120, "fridge", 0.3, "jars"),
    ("jelly", "Jelly", "packaged", 120, "fridge", 0.3, "jars"),
    ("hummus", "Hummus", "prepared_food", 5, "fridge", 0.25, "tubs"),
    ("pesto", "Pesto", "packaged", 7, "fridge", 0.2, "jars"),
    ("guacamole", "Guacamole", "prepared_food", 3, "fridge", 0.25, "tubs"),
    ("pasta sauce", "Pasta Sauce", "packaged", 7, "fridge", 0.45, "jars"),
    ("salad dressing", "Salad Dressing", "packaged", 60, "fridge", 0.3, "bottles"),
    ("sugar", "Sugar", "packaged", 365, "pantry", 1.0, "kg"),
    ("jaggery", "Jaggery", "packaged", 180, "pantry", 0.5, "kg"),
    ("salt", "Salt", "packaged", 365, "pantry", 1.0, "kg"),
    ("turmeric", "Turmeric", "packaged", 180, "pantry", 0.1, "packs"),
    ("cumin", "Cumin", "packaged", 180, "pantry", 0.1, "packs"),
    ("cinnamon", "Cinnamon", "packaged", 180, "pantry", 0.1, "packs"),
    ("black pepper", "Black Pepper", "packaged", 180, "pantry", 0.1, "packs"),
    ("masala", "Masala / Spice Blend", "packaged", 180, "pantry", 0.1, "packs"),

    # --- Prepared / Chilled / Frozen / Snacks ---
    ("idli", "Idli / Dosa Batter", "prepared_food", 4, "fridge", 0.75, "packs"),
    ("dosa", "Idli / Dosa Batter", "prepared_food", 4, "fridge", 0.75, "packs"),
    ("batter", "Idli / Dosa Batter", "prepared_food", 4, "fridge", 0.75, "packs"),
    ("cooked", "Prepared Meal / Leftovers", "prepared_food", 2, "fridge", 0.5, "containers"),
    ("soup", "Soup", "prepared_food", 4, "fridge", 0.4, "containers"),
    ("salad", "Prepared Salad", "produce", 3, "fridge", 0.3, "packs"),
    ("sandwich", "Sandwich", "prepared_food", 2, "fridge", 0.3, "packs"),
    ("sushi", "Sushi", "prepared_food", 1, "fridge", 0.3, "packs"),
    ("pizza", "Pizza", "prepared_food", 3, "fridge", 0.5, "boxes"),
    ("broth", "Broth / Stock", "packaged", 7, "fridge", 0.5, "cartons"),
    ("ice cream", "Ice Cream", "dairy", 30, "freezer", 0.5, "tubs"),
    ("gelato", "Gelato", "dairy", 30, "freezer", 0.5, "tubs"),
    ("chocolate", "Chocolate", "packaged", 120, "pantry", 0.15, "bars"),
    ("crackers", "Crackers", "packaged", 90, "pantry", 0.2, "boxes"),
    ("chips", "Chips / Crisps", "packaged", 60, "pantry", 0.15, "bags"),
    ("popcorn", "Popcorn", "packaged", 90, "pantry", 0.15, "bags"),
    ("pretzels", "Pretzels", "packaged", 90, "pantry", 0.2, "bags"),
    ("yeast", "Yeast", "packaged", 180, "pantry", 0.05, "packs"),
    ("baking powder", "Baking Powder", "packaged", 180, "pantry", 0.1, "tins"),
    ("baking soda", "Baking Soda", "packaged", 180, "pantry", 0.2, "boxes"),
]

# Pre-compile word-boundary patterns sorted longest-first so specific items
# like "orange juice" / "ground coffee" / "peanut butter" match before generic words.
_SORTED_GROCERY_PATTERNS = sorted(
    [
        (
            re.compile(rf"(?<![a-zA-Z]){re.escape(row[0])}(?:e?s)?(?![a-zA-Z])", re.I),
            row,
        )
        for row in SHELF_LIFE_TABLE
    ],
    key=lambda pair: len(pair[1][0]),
    reverse=True,
)

# Extra safe whole-word OCR typo aliases (e.g. "m1lk" -> "milk", "0range" -> "orange")
_OCR_LEET_MAP = str.maketrans({"0": "o", "1": "l", "5": "s"})

CATEGORY_FALLBACK_DAYS = {
    "dairy": 5,
    "bakery": 3,
    "produce": 5,
    "prepared_food": 2,
    "packaged": 30,
    "mixed_bundle": 2,
}


def match_grocery_item(raw_name: str, explicit_category: str = "") -> Optional[dict]:
    """
    Strictly check whether `raw_name` matches a known grocery item in the catalog
    using word-boundary matching (longest keyword wins).
    Returns normalized grocery dict when matched, or None when it is NOT a grocery.
    """
    text = raw_name.strip()
    if not text:
        return None

    for candidate in (text, text.translate(_OCR_LEET_MAP)):
        for pattern, (keyword, norm_name, cat, days, storage, weight_kg, unit) in _SORTED_GROCERY_PATTERNS:
            if pattern.search(candidate):
                return {
                    "normalized_name": norm_name,
                    "category": explicit_category or cat,
                    "shelf_life_days": days,
                    "storage_location": storage,
                    "default_weight_kg": weight_kg,
                    "default_unit": unit,
                    "matched_rule": keyword,
                    "is_grocery": True,
                }
    return None


def is_known_grocery(raw_name: str) -> bool:
    """Return True only when `raw_name` exists in the grocery catalog."""
    return match_grocery_item(raw_name) is not None


def normalize_item(raw_name: str, explicit_category: str = "") -> dict:
    """
    Normalize a grocery item name against the catalog.
    Falls back to category defaults for manual entries (with is_grocery=False).
    """
    matched = match_grocery_item(raw_name, explicit_category=explicit_category)
    if matched is not None:
        return matched

    cat = explicit_category or "produce"
    return {
        "normalized_name": raw_name.strip().title() or "Unidentified Item",
        "category": cat,
        "shelf_life_days": CATEGORY_FALLBACK_DAYS.get(cat, 4),
        "storage_location": "pantry" if cat == "packaged" else "fridge",
        "default_weight_kg": 0.5,
        "default_unit": "units",
        "matched_rule": "category_default",
        "is_grocery": False,
    }


def compute_reminder_dates(
    purchase_date: date,
    shelf_life_days: int,
    storage_location: str = "fridge",
) -> Tuple[datetime, datetime]:
    """
    Compute estimated reminder date and 48-hour lead alert timestamp.
    Note: explicitly a reminder rather than a safety guarantee.
    """
    multiplier = 1.0
    if storage_location == "freezer":
        multiplier = 3.0
    adjusted_days = max(1, int(round(shelf_life_days * multiplier)))

    reminder_dt = timezone.make_aware(
        datetime.combine(purchase_date + timedelta(days=adjusted_days), time(hour=18, minute=0))
    )
    lead_hours = getattr(settings, "DEFAULT_REMINDER_LEAD_HOURS", 48)
    alert_dt = reminder_dt - timedelta(hours=lead_hours)
    return reminder_dt, alert_dt
