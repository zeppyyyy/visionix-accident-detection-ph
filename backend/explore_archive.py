"""Quick exploration of the Road Accident CSV dataset."""
import zipfile
import pandas as pd

with zipfile.ZipFile('archive.zip') as zf:
    with zf.open('Road Accident Data.csv') as f:
        df = pd.read_csv(f, encoding='utf-8')

print(f"Total rows : {len(df):,}")
print(f"Columns    : {len(df.columns)}")
print(f"Years      : {sorted(df['Year'].unique())}")
print()

print("=== Accident Severity ===")
print(df['Accident_Severity'].value_counts().to_string())

print("\n=== Weather Conditions (top 8) ===")
print(df['Weather_Conditions'].value_counts().head(8).to_string())

print("\n=== Road Type ===")
print(df['Road_Type'].value_counts().to_string())

print("\n=== Vehicle Type (top 10) ===")
print(df['Vehicle_Type'].value_counts().head(10).to_string())

print("\n=== Light Conditions ===")
print(df['Light_Conditions'].value_counts().to_string())

print("\n=== Urban or Rural ===")
print(df['Urban_or_Rural_Area'].value_counts().to_string())

print(f"\n=== Casualties ===")
print(f"  Max: {df['Number_of_Casualties'].max()}")
print(f"  Mean: {df['Number_of_Casualties'].mean():.2f}")
print(f"  Total: {df['Number_of_Casualties'].sum():,}")

print("\n=== Missing values ===")
nulls = df.isnull().sum()
print(nulls[nulls > 0].to_string())
