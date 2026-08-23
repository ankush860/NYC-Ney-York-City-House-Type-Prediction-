from fastapi import FastAPI
import pandas as pd 
from pydantic import BaseModel,Field
import joblib
from fastapi.middleware.cors import CORSMiddleware




app = FastAPI()

# this is used to allow the backend and fronted is connect to each ohter
app.add_middleware(
     CORSMiddleware,
     allow_origins = ['*'],
     allow_methods = ['*'],
     allow_headers = ['*'],
)


COLUMNS = ['neighbourhood_group', 'neighbourhood', 'latitude', 'longitude',
       'room_type', 'price', 'minimum_nights', 'number_of_reviews',
       'reviews_per_month', 'calculated_host_listings_count',
       'availability_365']

model = joblib.load('Model_pipeline.pkl')

# pydantic Model = the input validation 


class Features(BaseModel):
       
        neighbourhood_group: str = Field(
        ..., min_length = 1,
        description="Neighbourhood group of the property"
    )

        neighbourhood: str = Field(
            ..., min_length = 1,
            description="Neighbourhood where the property is located"
        )

        latitude: float = Field(
            ...,
            ge=-90,
            le=90,
            description="Latitude must be between -90 and 90"
        )

        longitude: float = Field(
            ...,
            ge=-180,
            le=180,
            description="Longitude must be between -180 and 180"
        )

        price: float = Field(
            ...,
            ge=0,
            description="Price must be greater than or equal to 0"
        )

        minimum_nights: int = Field(
            ...,
            ge=1,
            description="Minimum nights must be at least 1"
        )

        number_of_reviews: int = Field(
            ...,
            ge=0,
            description="Number of reviews cannot be negative"
        )

        reviews_per_month: float = Field(
            ...,
            ge=0,
            description="Reviews per month cannot be negative"
        )

        calculated_host_listings_count: int = Field(
            ...,
            ge=0,
            description="Host listing count cannot be negative"
        )

        availability_365: int = Field(
            ...,
            ge=0,
            le=365,
            description="Availability must be between 0 and 365 days"
        )



@app.get('/')
def greet():
    return 'Hello Guyss'

@app.post('/predict')
def predic(features:Features):
    row = pd.DataFrame([features.dict()],columns= COLUMNS)
    prediction = model.predict(row)
    probability = model.predict_proba(row)

    return {
    'predicted_room_type': prediction.tolist()[0],
    'probability': probability.tolist()}