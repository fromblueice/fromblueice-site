import pandas as pd, numpy as np, re
a=6378137.0; e=0.0818191908426
def inv(x,y,phi_c=np.radians(71),lon0=0):
    # south polar stereo: flip signs
    x=np.asarray(x); y=-np.asarray(y)  # use north formulas with y flipped
    t=lambda p: np.tan(np.pi/4-p/2)/((1-e*np.sin(p))/(1+e*np.sin(p)))**(e/2)
    mc=np.cos(phi_c)/np.sqrt(1-e**2*np.sin(phi_c)**2)
    rho=np.hypot(x,y); tt=rho*t(phi_c)/(a*mc)
    chi=np.pi/2-2*np.arctan(tt)
    phi=chi+(e**2/2+5*e**4/24+e**6/12)*np.sin(2*chi)+(7*e**4/48+29*e**6/240)*np.sin(4*chi)+(7*e**6/120)*np.sin(6*chi)
    lon=np.arctan2(x,-y)
    return np.degrees(lon), -np.degrees(phi)
l=pd.read_csv('loc.csv')
l['lon'],l['lat']=inv(l.new_x,l.new_y)
print(l[l.Name.str.startswith('Allan Hills A7')].head(6)[['Name','lat','lon']])
print(l.groupby('abbrevs')[['lat','lon']].agg(['mean','std']).round(3).head(12))
print(l[['lat','lon']].round(5).drop_duplicates().shape)
l.to_pickle('l.pkl')
